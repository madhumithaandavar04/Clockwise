import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Calendar } from './Calendar';
import { DateRangePicker } from './DateRangePicker';
import { GlobeIcon } from './icons';
import { Grid, type CellTarget, type Column } from './Grid';
import { Popover } from './Popover';
import { ProjectsPicker } from './ProjectsPicker';
import { GROUP_LABELS, LEVELS, groupRows, toCsv } from './report';
import {
  addDays, dayClass, dayOf, formatSeconds, listDays, periodKeyOf, weekStartOf, weekday,
  type Period, type ValueFormat,
} from './time';
import { useInvoke } from './useInvoke';
import { WorklogDialog } from './WorklogDialog';
import type { Group, Meta, Query, Report } from '../../../src/types';

const TABS = ['Timesheet', 'Calendar'] as const;
const ZONES = Intl.supportedValuesOf('timeZone');
const LOCAL_ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const ALL_GROUPS = Object.keys(GROUP_LABELS) as Group[];
const DEFAULT_LEVELS: Group[] = ['user', 'issue'];
const cityOf = (zone: string) => zone.split('/').pop()!.replace(/_/g, ' ');
const zoneLabel = (zone: string) => zone.replace(/_/g, ' ');
/** Modern city names for zones the browser's Intl data still reports under their old colonial-era id, so searching either name finds them. */
const ZONE_ALIASES: Record<string, string> = {
  'Asia/Calcutta': 'Kolkata',
  'Asia/Rangoon': 'Yangon',
  'Asia/Katmandu': 'Kathmandu',
  'Asia/Saigon': 'Ho Chi Minh',
  'Europe/Kiev': 'Kyiv',
};

type FilterKind = 'epic' | 'group' | 'user' | 'issueType' | 'issueKeys';
const FILTER_LABELS: Record<FilterKind, string> = {
  epic: 'Epic', group: 'Group', user: 'User', issueType: 'Issue type', issueKeys: 'Issue keys',
};
/** Text for the Filter "+" menu only, matching Clockwork's exact wording there. */
const FILTER_MENU_LABELS: Record<FilterKind, string> = {
  epic: 'Epic', group: 'Groups', user: 'Users', issueType: 'Issue Type', issueKeys: 'Issue Keys',
};
const ALL_FILTERS = Object.keys(FILTER_LABELS) as FilterKind[];
const DEFAULT_FILTERS: FilterKind[] = ['issueType', 'user'];

function presets(timeZone: string): Record<string, [string, string]> {
  const today = dayOf(Date.now(), timeZone);
  const week = weekStartOf(today);
  const month = `${today.slice(0, 7)}-01`;
  const lastMonthEnd = addDays(month, -1);
  const lastMonth = `${lastMonthEnd.slice(0, 7)}-01`;
  return {
    'Current Week': [week, addDays(week, 6)],
    'Previous Week': [addDays(week, -7), addDays(week, -1)],
    'Last 7 days': [addDays(today, -6), today],
    'Last 31 days': [addDays(today, -30), today],
    'Current Month': [month, today],
    'Previous Month': [lastMonth, lastMonthEnd],
  };
}

function TimeZonePanel({ value, onSelect }: { value: string; onSelect: (zone: string) => void }) {
  const [search, setSearch] = useState('');
  const zones = [...new Set([value, ...ZONES])];
  const term = search.toLowerCase();
  const filtered = zones.filter((z) => zoneLabel(z).toLowerCase().includes(term) || (ZONE_ALIASES[z] ?? '').toLowerCase().includes(term));
  return (
    <div style={{ minWidth: 280 }}>
      <label className="search">
        <input placeholder="Type to search" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
      </label>
      <div className="checklist">
        {filtered.map((z) => (
          <button key={z} type="button" className="menu-item" onClick={() => onSelect(z)}>
            {zoneLabel(z)}{ZONE_ALIASES[z] && ` (${ZONE_ALIASES[z]})`}
          </button>
        ))}
        {!filtered.length && <p className="hint">No time zones match.</p>}
      </div>
    </div>
  );
}

function TimeZonePicker({ value, onSelect }: { value: string; onSelect: (zone: string) => void }) {
  return (
    <Popover label={<><GlobeIcon /> {ZONE_ALIASES[value] ?? cityOf(value)}</>} panelClassName="menu-popover">
      {(close) => <TimeZonePanel value={value} onSelect={(zone) => { onSelect(zone); close(); }} />}
    </Popover>
  );
}

/** A compact dropdown trigger sized to its own current text, not the widest option — avoids the native <select> width/chevron quirks. */
function InlineSelect({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: [string, string][] }) {
  const current = options.find(([id]) => id === value)?.[1] ?? '';
  return (
    <Popover
      panelClassName="menu-popover"
      renderTrigger={(toggle) => (
        <button type="button" className="inline-select" onClick={toggle}>
          {current}<span className="chevron">▾</span>
        </button>
      )}
    >
      {(close) => (
        <div className="menu-list">
          {options.map(([id, text]) => (
            <button key={id} type="button" className="menu-item" onClick={() => { onChange(id); close(); }}>{text}</button>
          ))}
        </div>
      )}
    </Popover>
  );
}

/** A searchable, checkbox issue picker for the "Issue keys" filter, matching Clockwork's own. */
function IssueKeysPanel({ value, projects, onApply }: { value: string[]; projects: string[]; onApply: (keys: string[]) => void }) {
  const { call } = useInvoke();
  const [text, setText] = useState('');
  const [results, setResults] = useState<{ key: string; summary: string }[]>([]);
  const [pending, setPending] = useState<string[]>(value);

  useEffect(() => {
    const handle = setTimeout(() => {
      call<{ key: string; summary: string }[]>('searchIssues', { text, projects: projects.length ? projects : undefined })
        .then((next) => next && setResults(next));
    }, 250);
    return () => clearTimeout(handle);
  }, [text, projects.join(',')]);

  const toggle = (key: string) => setPending(pending.includes(key) ? pending.filter((k) => k !== key) : [...pending, key]);
  const allSelected = results.length > 0 && results.every((r) => pending.includes(r.key));
  const toggleAll = () => setPending(
    allSelected
      ? pending.filter((k) => !results.some((r) => r.key === k))
      : [...new Set([...pending, ...results.map((r) => r.key)])],
  );

  return (
    <div style={{ minWidth: 340 }}>
      <label className="search">
        <input placeholder="Type to search" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      </label>
      <div className="checklist">
        {results.map((r) => (
          <label key={r.key} className="check">
            <input type="checkbox" checked={pending.includes(r.key)} onChange={() => toggle(r.key)} />
            {r.key} - {r.summary}
          </label>
        ))}
        {!results.length && <p className="hint">No issues match.</p>}
      </div>
      <div className="popover-actions" style={{ justifyContent: 'space-between' }}>
        <button type="button" className="link" onClick={toggleAll}>{allSelected ? 'Clear selected items' : 'Select all items'}</button>
        <button type="button" className="primary" onClick={() => onApply(pending)}>Add Filter</button>
      </div>
    </div>
  );
}

function IssueKeysFilter({ value, projects, onApply }: { value: string[]; projects: string[]; onApply: (keys: string[]) => void }) {
  return (
    <Popover
      panelClassName="menu-popover issue-keys-popover"
      renderTrigger={(toggle) => (
        <button type="button" className="inline-select" onClick={toggle}>
          {value.length ? value.join(', ') : 'All issues'}<span className="chevron">▾</span>
        </button>
      )}
    >
      {(close) => <IssueKeysPanel value={value} projects={projects} onApply={(keys) => { onApply(keys); close(); }} />}
    </Popover>
  );
}

function ageLabel(ms: number) {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return '< 1 minute ago';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours} hour${hours === 1 ? '' : 's'} ago`;
}

function buildColumns(days: string[], period: Period, timeZone: string): Column[] {
  const byKey = new Map<string, string[]>();
  for (const day of days) {
    const key = periodKeyOf(day, period);
    byKey.set(key, [...(byKey.get(key) ?? []), day]);
  }
  return [...byKey.entries()].map(([key, inPeriod]) => ({
    key,
    days: inPeriod,
    className: period === 'day' ? dayClass(inPeriod[0], timeZone) : '',
    label:
      period === 'day' ? (
        <>{inPeriod[0].slice(8)}<br />{new Date(inPeriod[0]).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' })}</>
      ) : period === 'week' ? `Wk of ${inPeriod[0].slice(5)}`
      : period === 'month' ? new Date(`${key}-01`).toLocaleDateString('en', { month: 'short', year: 'numeric', timeZone: 'UTC' })
      : key,
  }));
}

export function ProjectPage({ projectKey, siteUrl }: { projectKey: string; siteUrl?: string }) {
  const { call, error, busy } = useInvoke();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Timesheet');
  const [query, setQuery] = useState<Query>(() => {
    const [from, to] = presets(LOCAL_ZONE)['Current Week'];
    return { from, to, projects: [projectKey], issueType: '', timeZone: LOCAL_ZONE, epic: '', group: '', issueKeys: [] };
  });
  const [levels, setLevels] = useState<Group[]>(DEFAULT_LEVELS);
  const [period, setPeriod] = useState<Period>('day');
  const [valueFormat, setValueFormat] = useState<ValueFormat>('time');
  const [user, setUser] = useState('');
  const [activeFilters, setActiveFilters] = useState<FilterKind[]>(DEFAULT_FILTERS);
  const [epics, setEpics] = useState<{ key: string; summary: string }[]>([]);
  const [meta, setMeta] = useState<Meta>();
  const [report, setReport] = useState<Report>();
  const [csv, setCsv] = useState('');
  const [target, setTarget] = useState<CellTarget>();
  const [loadedAt, setLoadedAt] = useState<number>();
  const [now, setNow] = useState(Date.now());
  const latest = useRef(0);

  const load = async () => {
    const request = ++latest.current;
    setReport(undefined);
    setCsv('');
    const next = await call<Report>('getReport', { query });
    if (request === latest.current) {
      setReport(next);
      setLoadedAt(Date.now());
    }
  };

  useEffect(() => {
    load();
  }, [query]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    call<Meta>('getMeta', { project: projectKey }).then((next) => next && setMeta(next));
  }, [projectKey]);

  useEffect(() => {
    if (!activeFilters.includes('epic')) return;
    call<{ key: string; summary: string }[]>('getEpics', { projects: query.projects }).then((next) => next && setEpics(next));
  }, [activeFilters.includes('epic'), query.projects.join(',')]);

  const change = (patch: Partial<Query>) => setQuery({ ...query, ...patch });
  const days = listDays(query.from, query.to);
  const columns = useMemo(() => buildColumns(days, period, query.timeZone), [query.from, query.to, period, query.timeZone]);
  const entries = (report?.entries ?? []).filter((entry) => !user || entry.authorId === user);
  const users = new Map((report?.entries ?? []).map((entry) => [entry.authorId, entry.author]));
  const remainingGroups = ALL_GROUPS.filter((g) => !levels.includes(g));
  const format = (seconds: number) => formatSeconds(seconds, valueFormat);
  const isWorkday = (day: string) => weekday(day) % 6 !== 0;
  const workDaySeconds = (meta?.workDayHours ?? 8) * 3600;
  const expected = {
    perColumn: columns.map((column) => column.days.filter(isWorkday).length * workDaySeconds),
    total: days.filter(isWorkday).length * workDaySeconds,
  };

  const exportCsv = () => {
    const text = toCsv(entries, report!.issues, query.timeZone);
    setCsv(text);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([`\ufeff${text}`], { type: 'text/csv' }));
    link.download = `timesheet_${query.from}_${query.to}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const addLevel = (g: Group) => g && setLevels([...levels, g]);
  const removeLevel = (i: number) => levels.length > 1 && setLevels(levels.filter((_, idx) => idx !== i));

  const remainingFilters = ALL_FILTERS.filter((f) => !activeFilters.includes(f));
  const addFilter = (kind: FilterKind) => kind && setActiveFilters([...activeFilters, kind]);
  const removeFilter = (kind: FilterKind) => {
    setActiveFilters(activeFilters.filter((k) => k !== kind));
    if (kind === 'user') setUser('');
    else if (kind === 'issueType') change({ issueType: '' });
    else if (kind === 'epic') change({ epic: '' });
    else if (kind === 'group') change({ group: '' });
    else if (kind === 'issueKeys') change({ issueKeys: [] });
  };

  const renderFilter = (kind: FilterKind) => {
    switch (kind) {
      case 'user':
        return <InlineSelect value={user} onChange={setUser} options={[['', 'Everyone'], ...users]} />;
      case 'issueType':
        return (
          <InlineSelect
            value={query.issueType}
            onChange={(issueType) => change({ issueType })}
            options={[['', 'All types'], ...(meta?.issueTypes ?? []).map((t): [string, string] => [t, t])]}
          />
        );
      case 'epic':
        return (
          <InlineSelect
            value={query.epic}
            onChange={(epic) => change({ epic })}
            options={[['', 'Any epic'], ...epics.map((e): [string, string] => [e.key, `${e.key} ${e.summary}`])]}
          />
        );
      case 'group':
        return (
          <input
            key={query.group}
            placeholder="Group name"
            defaultValue={query.group}
            onBlur={(e) => change({ group: e.target.value.trim() })}
          />
        );
      case 'issueKeys':
        return <IssueKeysFilter value={query.issueKeys} projects={query.projects} onApply={(issueKeys) => change({ issueKeys })} />;
    }
  };

  const select = (value: string, onChange: (value: string) => void, options: [string, string][], label: string, pill = false, icon: ReactNode = '', className = '') => (
    <label className={[pill && 'pill', className].filter(Boolean).join(' ') || undefined} aria-label={pill && label ? label : undefined}>
      {pill ? icon : label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
  );

  return (
    <div className="page">
      {loadedAt && (
        <div className="app-header">
          <div className="meta">
            <span>✓ Data from {ageLabel(now - loadedAt)}</span>
            <button className="icon-btn" title="Refresh" onClick={load}>↺</button>
          </div>
        </div>
      )}

      <div className="tabs">
        {TABS.map((name) => (
          <button key={name} className={name === tab ? 'active' : ''} onClick={() => setTab(name)}>{name}</button>
        ))}
      </div>

      <div className="card">
      <div className="toolbar">
        <DateRangePicker from={query.from} to={query.to} timeZone={query.timeZone} presets={presets(query.timeZone)} onApply={(from, to) => change({ from, to })} />
        <ProjectsPicker options={meta?.projects ?? []} selected={query.projects} onApply={(projects) => change({ projects })} />
        <TimeZonePicker value={query.timeZone} onSelect={(timeZone) => change({ timeZone })} />
        <button className="primary" style={{ marginLeft: 'auto' }} onClick={() => setTarget({ day: dayOf(Date.now(), query.timeZone), entries: [] })}>+ Add worklog</button>
      </div>

      <div className="toolbar breakdown">
        <span className="section-label">Filter</span>
        {activeFilters.map((kind) => (
          <span key={kind} className="pill-group">
            <span className="pill-tag">
              {FILTER_LABELS[kind]}: {renderFilter(kind)}
              <button className="link" onClick={() => removeFilter(kind)}>×</button>
            </span>
          </span>
        ))}
        {remainingFilters.length > 0 && (
          <Popover label="+" variant="add" panelClassName="menu-popover">
            {(close) => (
              <div className="menu-list">
                {remainingFilters.map((f) => (
                  <button key={f} type="button" className="menu-item" onClick={() => { addFilter(f); close(); }}>
                    {FILTER_MENU_LABELS[f]}
                  </button>
                ))}
              </div>
            )}
          </Popover>
        )}
      </div>

      {tab === 'Timesheet' && (
        <div className="toolbar breakdown">
          <span className="section-label">Breakdown</span>
          {levels.map((g, i) => (
            <span key={i} className="pill-group">
              {i > 0 && <span className="hint">›</span>}
              <span className="pill-tag">
                {GROUP_LABELS[g]}
                {levels.length > 1 && <button className="link" onClick={() => removeLevel(i)}>×</button>}
              </span>
            </span>
          ))}
          {remainingGroups.length > 0 && (
            <Popover label="+" variant="add" panelClassName="menu-popover">
              {(close) => (
                <div className="menu-list">
                  {remainingGroups.map((g) => (
                    <button key={g} type="button" className="menu-item" onClick={() => { addLevel(g); close(); }}>
                      {GROUP_LABELS[g]}
                    </button>
                  ))}
                </div>
              )}
            </Popover>
          )}
          <span className="section-label" style={{ marginLeft: 'auto' }}>Show as</span>
          {select(valueFormat, (v) => setValueFormat(v as ValueFormat), [['time', 'Time'], ['minutes', 'Minutes'], ['hours', 'Hours'], ['mandays', 'Mandays']], '')}
          {select(period, (v) => setPeriod(v as Period), [['day', 'Days'], ['week', 'Weeks'], ['month', 'Months'], ['quarter', 'Quarters']], '')}
          <button className="icon-btn" title="Export CSV" disabled={!entries.length} onClick={exportCsv}>⬇</button>
        </div>
      )}

      {error && <p className="error">{error}</p>}
      {csv && (
        <details>
          <summary>Download did not start? Copy the CSV here</summary>
          <textarea readOnly value={csv} onFocus={(e) => e.target.select()} />
        </details>
      )}

      {!report && busy && <p>Loading…</p>}
      {report && (
        <>
          {report.truncated && <p className="error">Too many issues to show them all. Narrow the dates or pick a project.</p>}
          {tab === 'Timesheet' ? (
            <Grid
              rows={groupRows(entries, report.issues, levels.map((g) => LEVELS[g]))}
              entries={entries}
              columns={columns}
              timeZone={query.timeZone}
              format={format}
              onOpen={setTarget}
              expected={expected}
              siteUrl={siteUrl}
              userDepths={levels.map((g, i) => (g === 'user' ? i : -1)).filter((i) => i >= 0)}
            />
          ) : (
            <Calendar entries={entries} days={days} timeZone={query.timeZone} onOpen={setTarget} />
          )}
        </>
      )}
      </div>

      {target && meta && (
        <WorklogDialog
          target={target}
          me={meta.me}
          meta={meta}
          timeZone={query.timeZone}
          issues={report?.issues}
          siteUrl={siteUrl}
          onClose={() => setTarget(undefined)}
          onSaved={() => {
            setTarget(undefined);
            load();
          }}
        />
      )}
    </div>
  );
}
