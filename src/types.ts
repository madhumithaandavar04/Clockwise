export interface Timer {
  issueKey: string;
  startedAt: number;
  auto?: boolean;
}

export interface TimerState {
  issueKey: string;
  timer: Timer | null;
}

export interface Entry {
  id: string;
  issueKey: string;
  authorId: string;
  author: string;
  startedAt: number;
  seconds: number;
  note: string;
}

export interface Issue {
  key: string;
  summary: string;
  project: string;
  type: string;
  iconUrl: string;
  originalEstimate: number | null;
  remainingEstimate: number | null;
  components: string[];
  fixVersions: string[];
  affectsVersions: string[];
  labels: string[];
  status: string;
  epic: string | null;
  parent: string | null;
}

export interface Query {
  from: string;
  to: string;
  projects: string[];
  issueType: string;
  timeZone: string;
  epic: string;
  group: string;
  issueKeys: string[];
}

export interface Report {
  entries: Entry[];
  issues: Record<string, Issue>;
  truncated: boolean;
}

export interface Meta {
  me: string;
  projects: { key: string; name: string }[];
  issueTypes: string[];
  workDayHours: number;
}

export type Group =
  | 'user'
  | 'project'
  | 'issue'
  | 'component'
  | 'fixVersion'
  | 'affectsVersion'
  | 'issueType'
  | 'epic'
  | 'parent'
  | 'status'
  | 'label'
  | 'worklog';

export interface Settings {
  startStatusIds: string[];
  maxAutoHours: number;
  workDayHours: number;
}

export interface SettingsData extends Settings {
  statuses: { id: string; name: string }[];
}
