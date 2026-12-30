import { kvs } from '@forge/kvs';
import { saveWorklog } from './worklog';
import type { Timer } from './types';

export const MIN_SECONDS = 60;
export const timerKey = (accountId: string) => `timer:${accountId}`;

export const getTimer = async (accountId: string) =>
  (await kvs.get<Timer>(timerKey(accountId))) ?? null;

export async function logTimer(accountId: string, timer: Timer, seconds: number, note?: string, actAs?: string) {
  await saveWorklog({ issueKey: timer.issueKey, startedAt: timer.startedAt, seconds, note }, actAs);
  await kvs.delete(timerKey(accountId));
}

export const elapsedSeconds = (timer: Timer) => Math.floor((Date.now() - timer.startedAt) / 1000);
