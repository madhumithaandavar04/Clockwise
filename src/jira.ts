import api, { route } from '@forge/api';

type Route = ReturnType<typeof route>;

export async function jira<T = any>(path: Route, options: { method?: string; body?: unknown } = {}, accountId?: string): Promise<T> {
  const response = await api.asUser(accountId).requestJira(path, {
    method: options.method ?? 'GET',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
  });
  if (!response.ok) {
    throw new Error(`Jira refused the request (status ${response.status}).`);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function hasPermission(permission: string, projectKey?: string): Promise<boolean> {
  const path = projectKey
    ? route`/rest/api/3/mypermissions?permissions=${permission}&projectKey=${projectKey}`
    : route`/rest/api/3/mypermissions?permissions=${permission}`;
  const data = await jira(path);
  return data.permissions[permission]?.havePermission === true;
}

/** People matching free text, for the Assignee filter in the Issue picker. */
export async function searchUsers(text: string): Promise<{ accountId: string; displayName: string; avatarUrl?: string }[]> {
  if (!text.trim()) return [];
  const users = await jira<any[]>(route`/rest/api/3/user/search?query=${text.trim()}&maxResults=20`);
  return users
    .filter((u) => u.accountType === 'atlassian')
    .map((u) => ({ accountId: u.accountId, displayName: u.displayName, avatarUrl: u.avatarUrls?.['24x24'] }));
}

/** Account IDs of every member of a Jira group, for the Groups filter. */
export async function groupMembers(groupName: string): Promise<Set<string>> {
  const ids = new Set<string>();
  let startAt = 0;
  let isLast = false;
  while (!isLast) {
    const page = await jira<any>(
      route`/rest/api/3/group/member?groupname=${groupName}&includeInactiveUsers=false&maxResults=200&startAt=${String(startAt)}`,
    );
    for (const user of page.values) ids.add(user.accountId);
    isLast = page.isLast;
    startAt += page.values.length || 200;
  }
  return ids;
}
