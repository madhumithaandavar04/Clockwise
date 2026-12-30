import { kvs } from '@forge/kvs';
import { getSettings } from './settings';
import { MIN_SECONDS, elapsedSeconds, getTimer, logTimer, timerKey } from './timer';

const ownerKey = (issueKey: string) => `auto:${issueKey}`;

/** Times the assignee while an issue is in one of the configured statuses. A running timer is never replaced. */
export async function autoTimer(event: any) {
  const change = event.changelog?.items?.find((item: any) => item.field === 'status');
  if (!change) return;

  const { startStatusIds, maxAutoHours } = await getSettings();
  const entering = startStatusIds.includes(String(change.to));
  if (entering === startStatusIds.includes(String(change.from))) return;

  const issueKey: string = event.issue.key;
  if (entering) {
    const accountId = event.issue.fields?.assignee?.accountId;
    if (!accountId || (await getTimer(accountId))) return;
    await kvs.set(timerKey(accountId), { issueKey, startedAt: Date.now(), auto: true });
    await kvs.set(ownerKey(issueKey), accountId);
    return;
  }

  const accountId = await kvs.get<string>(ownerKey(issueKey));
  if (!accountId) return;
  const timer = await getTimer(accountId);
  if (timer?.auto && timer.issueKey === issueKey) {
    const seconds = Math.min(elapsedSeconds(timer), maxAutoHours * 3600);
    if (seconds < MIN_SECONDS) await kvs.delete(timerKey(accountId));
    else await logTimer(accountId, timer, seconds, 'Logged automatically on status change', accountId);
  }
  await kvs.delete(ownerKey(issueKey));
}
