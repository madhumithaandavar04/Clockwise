import Resolver from '@forge/resolver';
import { kvs } from '@forge/kvs';
import { route } from '@forge/api';
import { jira, searchUsers } from './jira';
import { listEpics, loadReport, searchIssuesFor } from './report';
import { getSettings, loadSettings, saveSettings } from './settings';
import { MIN_SECONDS, elapsedSeconds, getTimer, logTimer, timerKey } from './timer';
import { getRemainingEstimate, listWorklogs, removeWorklog, saveWorklog } from './worklog';
import type { Meta, Timer, TimerState } from './types';

export { autoTimer } from './autoTimer';

const resolver = new Resolver();

const toState = (context: any, timer: Timer | null): TimerState => ({
  issueKey: context.extension.issue.key,
  timer,
});

resolver.define('getState', async ({ context }) =>
  toState(context, await getTimer(context.accountId!)));

resolver.define('start', async ({ context }) => {
  let timer = await getTimer(context.accountId!);
  if (!timer) {
    timer = { issueKey: context.extension.issue.key, startedAt: Date.now() };
    await kvs.set(timerKey(context.accountId!), timer);
  }
  return toState(context, timer);
});

resolver.define('stop', async ({ context, payload }) => {
  const timer = await getTimer(context.accountId!);
  if (timer) {
    const seconds = elapsedSeconds(timer);
    if (seconds < MIN_SECONDS) {
      throw new Error('Jira needs at least 1 minute. Keep the timer running or discard it.');
    }
    await logTimer(context.accountId!, timer, seconds, payload.note?.trim());
  }
  return toState(context, null);
});

resolver.define('discard', async ({ context }) => {
  await kvs.delete(timerKey(context.accountId!));
  return toState(context, null);
});

resolver.define('getMeta', async ({ context }): Promise<Meta> => {
  const [projects, types, settings] = await Promise.all([
    jira(route`/rest/api/3/project/search?maxResults=100&orderBy=name`),
    jira<any[]>(route`/rest/api/3/issuetype`),
    getSettings(),
  ]);
  return {
    me: context.accountId!,
    projects: projects.values.map(({ key, name }: any) => ({ key, name })),
    issueTypes: [...new Set(types.map((type) => type.name as string))].sort(),
    workDayHours: settings.workDayHours,
  };
});

resolver.define('getReport', ({ payload }) => loadReport(payload.query));

resolver.define('getEpics', ({ payload }) => listEpics(payload.projects));

resolver.define('searchIssues', ({ context, payload }) => searchIssuesFor(payload, context.accountId));

resolver.define('searchUsers', ({ payload }) => searchUsers(payload.text));

const starredKey = (accountId: string) => `starred:${accountId}`;

resolver.define('getStarred', async ({ context }) =>
  (await kvs.get<string[]>(starredKey(context.accountId!))) ?? []);

resolver.define('toggleStarred', async ({ context, payload }) => {
  const key = starredKey(context.accountId!);
  const current = (await kvs.get<string[]>(key)) ?? [];
  const next = current.includes(payload.issueKey)
    ? current.filter((k) => k !== payload.issueKey)
    : [...current, payload.issueKey];
  await kvs.set(key, next);
  return next;
});

resolver.define('getIssueWorklogs', ({ context }) => listWorklogs(context.extension.issue.key));

resolver.define('saveWorklog', async ({ payload }) => {
  const { issueKey, worklogId, originalIssueKey, startedAt, seconds, note, noteAdf, remainingSeconds } = payload.worklog;
  if (!issueKey || !Number.isFinite(startedAt) || !(seconds >= MIN_SECONDS)) {
    throw new Error('Enter an issue, a date and at least 1 minute.');
  }
  await saveWorklog({ issueKey, worklogId, originalIssueKey, startedAt, seconds, note, noteAdf, remainingSeconds });
});

resolver.define('deleteWorklog', async ({ payload }) => {
  await removeWorklog(payload.issueKey, payload.worklogId);
});

resolver.define('getRemainingEstimate', ({ payload }) =>
  payload.issueKey ? getRemainingEstimate(payload.issueKey as string) : -1);

resolver.define('getSettings', () => loadSettings());

resolver.define('saveSettings', async ({ payload }) => {
  await saveSettings(payload.settings);
});

export const handler = resolver.getDefinitions();
