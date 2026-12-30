import { route } from '@forge/api';
import { jira } from './jira';
import type { Entry } from './types';

const toJiraDate = (ms: number) => new Date(ms).toISOString().replace('Z', '+0000');

const toDocument = (text: string, adf?: unknown[]) => ({
  type: 'doc',
  version: 1,
  content: adf ?? (text ? [{ type: 'paragraph', content: [{ type: 'text', text }] }] : []),
});

/** Reads an Atlassian Document Format node back down to plain text. */
export const plainText = (node: any): string =>
  node?.text ?? (node?.content ?? []).map(plainText).join(node?.type === 'doc' ? '\n' : '');

const toEntry = (log: any, issueKey: string): Entry => ({
  id: log.id,
  issueKey,
  authorId: log.author.accountId,
  author: log.author.displayName,
  startedAt: Date.parse(log.started),
  seconds: log.timeSpentSeconds,
  note: plainText(log.comment),
});

/** Pages through every worklog on one issue, oldest API page first. */
export async function listWorklogs(issueKey: string): Promise<Entry[]> {
  const worklogs: any[] = [];
  let total = 0;
  do {
    const page = await jira(
      route`/rest/api/3/issue/${issueKey}/worklog?startAt=${String(worklogs.length)}&maxResults=100`,
    );
    total = page.total;
    if (!page.worklogs.length) break;
    worklogs.push(...page.worklogs);
  } while (worklogs.length < total);
  return worklogs.map((log) => toEntry(log, issueKey));
}

export interface WorklogInput {
  issueKey: string;
  worklogId?: string;
  /** The worklog's issue before this edit. Given only when it differs from issueKey, i.e. the user moved it to another issue. */
  originalIssueKey?: string;
  startedAt: number;
  seconds: number;
  note?: string;
  /** Rich-text content for the note, built by the Note editor's "rich text" mode. Takes priority over note. */
  noteAdf?: unknown[];
  /** When given, sets the issue's remaining estimate directly instead of letting Jira auto-reduce it. */
  remainingSeconds?: number;
}

/**
 * Adds a worklog, or updates it when worklogId is given. An undefined note keeps the existing comment.
 * A worklog's id only exists under its own issue, so moving one to another issue means deleting it there
 * (Jira restores that issue's remaining estimate on its own) and adding a fresh one under the new issue.
 */
export async function saveWorklog(
  { issueKey, worklogId, originalIssueKey, startedAt, seconds, note, noteAdf, remainingSeconds }: WorklogInput,
  accountId?: string,
) {
  if (worklogId && originalIssueKey && originalIssueKey !== issueKey) {
    await removeWorklog(originalIssueKey, worklogId);
    worklogId = undefined;
  }
  const body = {
    started: toJiraDate(startedAt),
    timeSpentSeconds: seconds,
    ...(noteAdf !== undefined && { comment: toDocument('', noteAdf) }),
    ...(noteAdf === undefined && note !== undefined && (note || worklogId) && { comment: toDocument(note) }),
  };
  const estimate = String(Math.max(0, remainingSeconds ?? 0));
  const path = remainingSeconds != null
    ? worklogId
      ? route`/rest/api/3/issue/${issueKey}/worklog/${worklogId}?adjustEstimate=new&newEstimate=${estimate}`
      : route`/rest/api/3/issue/${issueKey}/worklog?adjustEstimate=new&newEstimate=${estimate}`
    : worklogId
      ? route`/rest/api/3/issue/${issueKey}/worklog/${worklogId}`
      : route`/rest/api/3/issue/${issueKey}/worklog`;
  return jira(path, { method: worklogId ? 'PUT' : 'POST', body }, accountId);
}

/** The issue's current remaining estimate in seconds, or -1 when unset or unreadable. */
export async function getRemainingEstimate(issueKey: string): Promise<number> {
  try {
    const issue = await jira<any>(route`/rest/api/3/issue/${issueKey}?fields=timetracking`);
    return issue.fields.timetracking?.remainingEstimateSeconds ?? -1;
  } catch {
    return -1;
  }
}

export function removeWorklog(issueKey: string, worklogId: string) {
  return jira(route`/rest/api/3/issue/${issueKey}/worklog/${worklogId}`, { method: 'DELETE' });
}
