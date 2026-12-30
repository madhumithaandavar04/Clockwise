import { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import { hasPermission, jira } from './jira';
import type { Settings, SettingsData } from './types';

const KEY = 'settings';
const DEFAULTS: Settings = { startStatusIds: [], maxAutoHours: 8, workDayHours: 8 };

export const getSettings = async () => (await kvs.get<Settings>(KEY)) ?? DEFAULTS;

async function requireAdmin() {
  if (!(await hasPermission('ADMINISTER'))) throw new Error('Only a Jira admin can change these settings.');
}

export async function loadSettings(): Promise<SettingsData> {
  await requireAdmin();
  const statuses: any[] = await jira(route`/rest/api/3/status`);
  return {
    ...(await getSettings()),
    statuses: statuses
      .map(({ id, name, scope }) => ({ id, name: scope?.project ? `${name} (project ${scope.project.id}, id ${id})` : name }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function saveSettings({ startStatusIds, maxAutoHours, workDayHours }: Settings) {
  await requireAdmin();
  await kvs.set(KEY, {
    startStatusIds: startStatusIds.map(String),
    maxAutoHours: Math.min(24, Math.max(1, Number(maxAutoHours) || DEFAULTS.maxAutoHours)),
    workDayHours: Math.min(24, Math.max(0, Number.isFinite(Number(workDayHours)) ? Number(workDayHours) : DEFAULTS.workDayHours)),
  });
}
