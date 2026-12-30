import { useEffect, useState } from 'react';
import { BookmarkIcon } from './icons';
import { Popover } from './Popover';
import { useInvoke } from './useInvoke';
import type { Meta } from '../../../src/types';

interface Result {
  key: string;
  summary: string;
  iconUrl?: string;
}

interface UserResult {
  accountId: string;
  displayName: string;
  avatarUrl?: string;
}

const IssueIcon = ({ iconUrl }: { iconUrl?: string }) =>
  iconUrl ? <img src={iconUrl} width={14} height={14} alt="" /> : <BookmarkIcon />;

function ProjectsFilterPanel({ meta, selected, onApply, onCancel }: { meta: Meta; selected: string[]; onApply: (next: string[]) => void; onCancel: () => void }) {
  const [pending, setPending] = useState(selected);
  const toggle = (key: string) => setPending(pending.includes(key) ? pending.filter((k) => k !== key) : [...pending, key]);
  return (
    <>
      <div className="checklist">
        {meta.projects.map((p) => (
          <label key={p.key} className="check">
            <input type="checkbox" checked={pending.includes(p.key)} onChange={() => toggle(p.key)} />
            {p.name}
          </label>
        ))}
      </div>
      <div className="popover-actions">
        <button className="primary" onClick={() => onApply(pending)}>Apply</button>
        <button onClick={onCancel}>Cancel</button>
      </div>
    </>
  );
}

function ProjectsFilter({ meta, selected, onApply }: { meta: Meta; selected: string[]; onApply: (next: string[]) => void }) {
  return (
    <Popover label={<>Projects <span className="badge">{selected.length ? selected.length : 'all'}</span></>}>
      {(close) => <ProjectsFilterPanel meta={meta} selected={selected} onApply={(next) => { onApply(next); close(); }} onCancel={close} />}
    </Popover>
  );
}

function ListFilter({ label, options, value, onSelect }: { label: string; options: [string, string][]; value: string; onSelect: (value: string) => void }) {
  const current = options.find(([id]) => id === value)?.[1] ?? label;
  return (
    <Popover label={current} panelClassName="menu-popover">
      {(close) => (
        <div className="menu-list">
          {options.map(([id, text]) => (
            <button key={id} type="button" className="menu-item" onClick={() => { onSelect(id); close(); }}>{text}</button>
          ))}
        </div>
      )}
    </Popover>
  );
}

/** A people search for the Assignee filter, backed by Jira's own user search. */
function AssigneeFilterPanel({ value, onApply }: { value: string; onApply: (accountId: string, label: string) => void }) {
  const { call } = useInvoke();
  const [text, setText] = useState('');
  const [results, setResults] = useState<UserResult[]>([]);

  useEffect(() => {
    const handle = setTimeout(() => {
      if (!text.trim()) {
        setResults([]);
        return;
      }
      call<UserResult[]>('searchUsers', { text }).then((next) => next && setResults(next));
    }, 250);
    return () => clearTimeout(handle);
  }, [text]);

  return (
    <div style={{ minWidth: 240 }}>
      <div className="menu-list">
        <button type="button" className="menu-item" onClick={() => onApply('', 'Any assignee')}>Any assignee</button>
        <button type="button" className="menu-item" onClick={() => onApply('me', 'Assigned to me')}>Assigned to me</button>
      </div>
      <label className="search">
        <input placeholder="Search people" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      </label>
      <div className="checklist">
        {results.map((u) => (
          <div key={u.accountId} className="entry" style={{ cursor: 'pointer' }} onClick={() => onApply(u.accountId, u.displayName)}>
            {u.avatarUrl && <img src={u.avatarUrl} width={18} height={18} style={{ borderRadius: '50%' }} alt="" />}
            <span>{u.displayName}</span>
          </div>
        ))}
        {text.trim() && !results.length && <p className="hint">No people match.</p>}
      </div>
    </div>
  );
}

function AssigneeFilter({ label, value, onApply }: { label: string; value: string; onApply: (accountId: string, label: string) => void }) {
  return (
    <Popover label={label} panelClassName="menu-popover">
      {(close) => <AssigneeFilterPanel value={value} onApply={(id, text) => { onApply(id, text); close(); }} />}
    </Popover>
  );
}

function Content({ meta, onSelect }: { meta: Meta; onSelect: (key: string, iconUrl?: string) => void }) {
  const { call, error } = useInvoke();
  const [text, setText] = useState('');
  const [projects, setProjects] = useState<string[]>([]);
  const [assignee, setAssignee] = useState('');
  const [assigneeLabel, setAssigneeLabel] = useState('Assignee');
  const [issueType, setIssueType] = useState('');
  const [starredOnly, setStarredOnly] = useState(false);
  const [starred, setStarred] = useState<string[]>([]);
  const [results, setResults] = useState<Result[]>([]);

  useEffect(() => {
    call<string[]>('getStarred').then((next) => next && setStarred(next));
  }, []);

  useEffect(() => {
    if (starredOnly && !starred.length) {
      setResults([]);
      return;
    }
    const handle = setTimeout(() => {
      // "Projects: all" means every project this picker knows about, not no project clause at all —
      // Jira's search API rejects a JQL query with no bounding clause when there's no search text either.
      const effectiveProjects = projects.length ? projects : meta.projects.map((p) => p.key);
      call<Result[]>('searchIssues', {
        text,
        projects: effectiveProjects.length ? effectiveProjects : undefined,
        assignee,
        issueType,
        keys: starredOnly ? starred : undefined,
      }).then((next) => next && setResults(next));
    }, 250);
    return () => clearTimeout(handle);
  }, [text, projects.join(','), assignee, issueType, starredOnly, starred.join(',')]);

  const toggleStar = async (e: React.MouseEvent, key: string) => {
    e.stopPropagation();
    const next = await call<string[]>('toggleStarred', { issueKey: key });
    if (next) setStarred(next);
  };

  return (
    <div style={{ minWidth: 360 }}>
      <div className="toolbar">
        <ProjectsFilter meta={meta} selected={projects} onApply={setProjects} />
        <AssigneeFilter label={assigneeLabel} value={assignee} onApply={(id, label) => { setAssignee(id); setAssigneeLabel(label); }} />
        <button type="button" className={starredOnly ? 'pill-btn active' : 'pill-btn'} onClick={() => setStarredOnly(!starredOnly)}>★ Starred</button>
        <button type="button" className="pill-btn" disabled>Internal <span className="badge">PRO</span></button>
        <ListFilter label="Type" value={issueType} onSelect={setIssueType} options={[['', 'All types'], ...meta.issueTypes.map((t): [string, string] => [t, t])]} />
      </div>
      <label className="search">
        <input placeholder="Type to search" value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      </label>
      <div className="checklist">
        {results.map((r) => (
          <div key={r.key} className="entry" style={{ cursor: 'pointer' }} onClick={() => onSelect(r.key, r.iconUrl)}>
            <IssueIcon iconUrl={r.iconUrl} />
            <span><b>{r.key}</b> {r.summary}</span>
            <button type="button" className="link" onClick={(e) => toggleStar(e, r.key)}>
              {starred.includes(r.key) ? '★' : '☆'}
            </button>
          </div>
        ))}
        {!results.length && <p className="hint">{error || 'No issues match.'}</p>}
      </div>
    </div>
  );
}

interface Props {
  meta: Meta;
  value: string;
  iconUrl?: string;
  disabled?: boolean;
  onSelect: (issueKey: string, iconUrl?: string) => void;
}

export function IssuePicker({ meta, value, iconUrl, disabled, onSelect }: Props) {
  return (
    // A div, not a <label>: a real <label> auto-forwards a click to the first button
    // inside it, and once the popover opens, that's a filter button in its own content.
    <div className="field">
      Issue
      {disabled ? (
        <div className="issue-field">
          <IssueIcon iconUrl={iconUrl} />
          <span className="issue-field-text">{value}</span>
        </div>
      ) : (
        <Popover
          panelClassName="menu-popover issue-popover"
          renderTrigger={(toggle) => (
            <div className="issue-field" onClick={toggle}>
              {value && <IssueIcon iconUrl={iconUrl} />}
              <span className="issue-field-text">{value || 'Pick an issue…'}</span>
              {value && (
                <button type="button" className="link" onClick={(e) => { e.stopPropagation(); onSelect(''); }}>×</button>
              )}
              <span className="chevron">▾</span>
            </div>
          )}
        >
          {(close) => <Content meta={meta} onSelect={(key, icon) => { onSelect(key, icon); close(); }} />}
        </Popover>
      )}
    </div>
  );
}
