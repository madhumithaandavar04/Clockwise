import { dayOf, clockOf, hhmm } from './time';
import type { Entry, Group, Issue, Report } from '../../../src/types';

export interface Row {
  id: string;
  label: string;
  issue?: Issue;
  entries: Entry[];
  children: Row[];
}

type Head = Omit<Row, 'entries' | 'children'>;
type Level = (entry: Entry, issues: Report['issues']) => Head[];

const one = (head: Head): Head[] => [head];
const byUser: Level = (entry) => one({ id: entry.authorId, label: entry.author });
const byProject: Level = (entry, issues) => {
  const name = issues[entry.issueKey].project;
  return one({ id: name, label: name });
};
const byIssue: Level = (entry, issues) => {
  const issue = issues[entry.issueKey];
  return one({ id: issue.key, label: `${issue.key} ${issue.summary}`, issue });
};
const byIssueType: Level = (entry, issues) => one({ id: issues[entry.issueKey].type, label: issues[entry.issueKey].type });
const byStatus: Level = (entry, issues) => one({ id: issues[entry.issueKey].status, label: issues[entry.issueKey].status });
const byEpic: Level = (entry, issues) => {
  const epic = issues[entry.issueKey].epic;
  return one(epic ? { id: epic, label: epic } : { id: 'none', label: 'No epic' });
};
const byParent: Level = (entry, issues) => {
  const parent = issues[entry.issueKey].parent;
  return one(parent ? { id: parent, label: parent } : { id: 'none', label: 'No parent' });
};
const byWorklog: Level = (entry) => one({ id: entry.id, label: entry.note || 'No comment' });

/** Builds a multi-valued Level from an Issue array field, with a shared bucket when it's empty. */
const byMulti = (field: keyof Report['issues'][string], empty: string): Level => (entry, issues) => {
  const values = issues[entry.issueKey][field] as string[];
  return values.length ? values.map((value) => ({ id: value, label: value })) : [{ id: 'none', label: empty }];
};
const byComponent = byMulti('components', 'No component');
const byFixVersion = byMulti('fixVersions', 'No fix version');
const byAffectsVersion = byMulti('affectsVersions', 'No affects version');
const byLabel = byMulti('labels', 'No label');

/** One Level per breakdown dimension. The Timesheet UI picks and orders any chain of these to nest rows. */
export const LEVELS: Record<Group, Level> = {
  user: byUser,
  project: byProject,
  issue: byIssue,
  component: byComponent,
  fixVersion: byFixVersion,
  affectsVersion: byAffectsVersion,
  issueType: byIssueType,
  epic: byEpic,
  parent: byParent,
  status: byStatus,
  label: byLabel,
  worklog: byWorklog,
};

export const GROUP_LABELS: Record<Group, string> = {
  user: 'Users',
  project: 'Projects',
  issue: 'Issues',
  component: 'Components',
  fixVersion: 'Fix versions',
  affectsVersion: 'Affects versions',
  issueType: 'Issue Types',
  epic: 'Epics',
  parent: 'Parents',
  status: 'Current Status',
  label: 'Label',
  worklog: 'Worklogs',
};

export function groupRows(entries: Entry[], issues: Report['issues'], [level, ...rest]: Level[]): Row[] {
  const rows = new Map<string, Row>();
  for (const entry of entries) {
    for (const head of level(entry, issues)) {
      const row = rows.get(head.id) ?? { ...head, entries: [], children: [] };
      row.entries.push(entry);
      rows.set(head.id, row);
    }
  }
  return [...rows.values()]
    .map((row) => ({ ...row, children: rest.length ? groupRows(row.entries, issues, rest) : [] }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export const total = (entries: Entry[]) => entries.reduce((sum, entry) => sum + entry.seconds, 0);

/** Quotes a CSV cell and stops spreadsheet programs from running it as a formula. */
const cell = (value: string) => `"${(/^[=+\-@\t\r]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

export function toCsv(entries: Entry[], issues: Report['issues'], timeZone: string) {
  const header = ['Date', 'Start', 'User', 'Project', 'Issue', 'Summary', 'Time', 'Hours', 'Note'];
  const lines = [...entries]
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((entry) => {
      const issue = issues[entry.issueKey];
      return [
        dayOf(entry.startedAt, timeZone),
        clockOf(entry.startedAt, timeZone),
        entry.author,
        issue.project,
        issue.key,
        issue.summary,
        hhmm(entry.seconds),
        (entry.seconds / 3600).toFixed(2),
        entry.note,
      ];
    });
  return [header, ...lines].map((line) => line.map(cell).join(',')).join('\r\n');
}
