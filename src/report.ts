import { route } from '@forge/api';
import { groupMembers, jira } from './jira';
import { plainText } from './worklog';
import type { Entry, Issue, Query, Report } from './types';

const DAY = 86_400_000;
const MAX_DAYS = 31;
const MAX_ISSUES = 500;
const BATCH = 10;

const shiftDate = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

const quote = (value: string) => `"${value.replace(/["\\]/g, '\\$&')}"`;

const ISSUE_KEY = /^[A-Za-z][A-Za-z0-9_]*-\d+$/;

function buildJql({ from, to, projects, issueType, epic, issueKeys }: Query, authorId?: string) {
  const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
  const days = (Date.parse(to) - Date.parse(from)) / DAY + 1;
  if (!isDate(from) || !isDate(to) || !(days >= 1 && days <= MAX_DAYS)) {
    throw new Error(`Choose a date range of 1 to ${MAX_DAYS} days.`);
  }
  // Padded by a day each side because Jira and the chosen time zone can disagree on the date.
  const clauses = [`worklogDate >= "${shiftDate(from, -1)}"`, `worklogDate <= "${shiftDate(to, 1)}"`];
  if (projects.length) clauses.push(`project in (${projects.map(quote).join(',')})`);
  if (issueType) clauses.push(`issuetype = ${quote(issueType)}`);
  if (epic) clauses.push(`parent = ${quote(epic)}`);
  if (issueKeys.length) {
    if (!issueKeys.every((key) => ISSUE_KEY.test(key))) throw new Error('Issue keys must look like ABC-123.');
    clauses.push(`issuekey in (${issueKeys.join(',')})`);
  }
  if (authorId) clauses.push(`worklogAuthor = ${quote(authorId)}`);
  return clauses.join(' AND ');
}

/** Epics in the given projects, for the Epic filter's picker. */
export async function listEpics(projects: string[]): Promise<{ key: string; summary: string }[]> {
  if (!projects.length) return [];
  const jql = `project in (${projects.map(quote).join(',')}) AND issuetype = Epic ORDER BY created DESC`;
  const page = await jira(route`/rest/api/3/search/jql?jql=${jql}&fields=summary&maxResults=100`);
  return page.issues.map((issue: any) => ({ key: issue.key, summary: issue.fields.summary }));
}

/** Issues matching free text plus optional filters, for the Issue picker in the Worklog dialog. */
export async function searchIssuesFor(
  { text, projects, assignee, issueType, keys }: {
    text?: string; projects?: string[]; assignee?: string; issueType?: string; keys?: string[];
  },
  accountId?: string,
): Promise<{ key: string; summary: string; iconUrl?: string }[]> {
  const clauses: string[] = [];
  if (projects?.length) clauses.push(`project in (${projects.map(quote).join(',')})`);
  if (issueType) clauses.push(`issuetype = ${quote(issueType)}`);
  if (assignee === 'me' && accountId) clauses.push(`assignee = ${quote(accountId)}`);
  else if (assignee && assignee !== 'me') clauses.push(`assignee = ${quote(assignee)}`);
  if (keys?.length) clauses.push(`issuekey in (${keys.join(',')})`);
  if (text?.trim()) clauses.push(`summary ~ ${quote(`${text.trim()}*`)}`);
  const jql = `${clauses.join(' AND ')} ORDER BY updated DESC`.trim();
  const page = await jira(route`/rest/api/3/search/jql?jql=${jql}&fields=summary,issuetype&maxResults=20`);
  return page.issues.map((issue: any) => ({ key: issue.key, summary: issue.fields.summary, iconUrl: issue.fields.issuetype?.iconUrl }));
}

async function searchIssues(jql: string) {
  const issues: any[] = [];
  let token = '';
  do {
    const fields =
      'summary,project,issuetype,timeoriginalestimate,timeestimate,worklog,' +
      'components,fixVersions,versions,labels,status,parent';
    const page = await jira(
      token
        ? route`/rest/api/3/search/jql?jql=${jql}&fields=${fields}&maxResults=100&nextPageToken=${token}`
        : route`/rest/api/3/search/jql?jql=${jql}&fields=${fields}&maxResults=100`,
    );
    issues.push(...page.issues);
    token = page.nextPageToken ?? '';
  } while (token && issues.length < MAX_ISSUES);
  return { issues, truncated: Boolean(token) };
}

async function allWorklogs(issue: any, after: number, before: number): Promise<any[]> {
  const embedded = issue.fields.worklog;
  if (embedded && embedded.total <= embedded.worklogs.length) return embedded.worklogs;

  const worklogs: any[] = [];
  let total = 0;
  do {
    const page = await jira(
      route`/rest/api/3/issue/${issue.key}/worklog?startedAfter=${String(after)}&startedBefore=${String(before)}&startAt=${String(worklogs.length)}&maxResults=100`,
    );
    total = page.total;
    if (!page.worklogs.length) break;
    worklogs.push(...page.worklogs);
  } while (worklogs.length < total);
  return worklogs;
}

export async function loadReport(query: Query, authorId?: string): Promise<Report> {
  const [{ issues: found, truncated }, memberIds] = await Promise.all([
    searchIssues(buildJql(query, authorId)),
    query.group ? groupMembers(query.group) : Promise.resolve(null),
  ]);
  const after = Date.parse(query.from) - DAY;
  const before = Date.parse(query.to) + 2 * DAY;
  const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone: query.timeZone });
  const entries: Entry[] = [];
  const issues: Record<string, Issue> = {};

  for (let i = 0; i < found.length; i += BATCH) {
    await Promise.all(found.slice(i, i + BATCH).map(async (issue) => {
      for (const log of await allWorklogs(issue, after, before)) {
        const startedAt = Date.parse(log.started);
        const day = dayOf.format(startedAt);
        if (day < query.from || day > query.to || (authorId && log.author.accountId !== authorId)) continue;
        if (memberIds && !memberIds.has(log.author.accountId)) continue;
        entries.push({
          id: log.id,
          issueKey: issue.key,
          authorId: log.author.accountId,
          author: log.author.displayName,
          startedAt,
          seconds: log.timeSpentSeconds,
          note: plainText(log.comment),
        });
        const {
          summary, project, issuetype, timeoriginalestimate, timeestimate,
          components, fixVersions, versions, labels, status, parent,
        } = issue.fields;
        issues[issue.key] = {
          key: issue.key,
          summary,
          project: project.name,
          type: issuetype.name,
          iconUrl: issuetype.iconUrl,
          originalEstimate: timeoriginalestimate ?? null,
          remainingEstimate: timeestimate ?? null,
          components: (components ?? []).map((c: any) => c.name),
          fixVersions: (fixVersions ?? []).map((v: any) => v.name),
          affectsVersions: (versions ?? []).map((v: any) => v.name),
          labels: labels ?? [],
          status: status.name,
          epic: parent?.fields.issuetype.name === 'Epic' ? parent.key : null,
          parent: parent ? parent.key : null,
        };
      }
    }));
  }
  return { entries, issues, truncated };
}
