import { useEffect, useState } from 'react';
import { router } from '@forge/bridge';
import type { CellTarget } from './Grid';
import { BookmarkIcon } from './icons';
import { IssuePicker } from './IssuePicker';
import { Popover } from './Popover';
import { clockOf, hhmm, parseDuration, zonedToUtc } from './time';
import { useInvoke } from './useInvoke';
import type { Entry, Meta, Report } from '../../../src/types';

const DURATION_STEPS: [string, number][] = [['-1h', -3600], ['-15m', -900], ['+15m', 900], ['+1h', 3600], ['+4h', 14400]];

interface Props {
  target: CellTarget;
  me: string;
  meta: Meta;
  timeZone: string;
  issues?: Report['issues'];
  siteUrl?: string;
  onClose: () => void;
  onSaved: () => void;
}

function RowMenu({ confirming, onEdit, onDelete, onDuplicate }: { confirming: boolean; onEdit: () => void; onDelete: () => void; onDuplicate: () => void }) {
  return (
    <Popover label="⋯" variant="ellipsis" panelClassName="menu-popover" fixed>
      {(close) => (
        <div className="menu-list">
          <button type="button" className="menu-item" onClick={() => { onEdit(); close(); }}>Edit</button>
          <button type="button" className="menu-item" onClick={onDelete}>{confirming ? 'Confirm delete' : 'Delete'}</button>
          <button type="button" className="menu-item" onClick={() => { onDuplicate(); close(); }}>Duplicate</button>
        </div>
      )}
    </Popover>
  );
}

export function WorklogDialog({ target, me, meta, timeZone, issues, siteUrl, onClose, onSaved }: Props) {
  const { call, error, busy } = useInvoke();
  const [validationError, setValidationError] = useState('');
  const [editing, setEditing] = useState<Entry | null | undefined>(target.entries.length ? undefined : null);
  const [form, setForm] = useState(() => {
    const issueKey = target.template?.issueKey ?? target.issueKey ?? '';
    return {
      issueKey,
      iconUrl: issues?.[issueKey]?.iconUrl ?? '',
      date: target.day,
      time: target.template ? clockOf(target.template.startedAt, timeZone) : '09:00',
      duration: target.template ? hhmm(target.template.seconds) : '',
      note: target.template?.note ?? '',
      remaining: '',
    };
  });
  const [confirmId, setConfirmId] = useState('');

  const fetchRemaining = async (issueKey: string) => {
    if (!issueKey) return;
    const seconds = await call<number>('getRemainingEstimate', { issueKey });
    if (seconds != null && seconds >= 0) setForm((f) => ({ ...f, remaining: hhmm(seconds) }));
  };

  useEffect(() => {
    if (editing !== undefined) fetchRemaining(form.issueKey);
    // Only on mount, for a dialog that opens straight into the add/edit form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const edit = (entry: Entry | null) => {
    setEditing(entry);
    const issueKey = entry?.issueKey ?? target.issueKey ?? '';
    setForm({
      issueKey,
      iconUrl: issues?.[issueKey]?.iconUrl ?? '',
      date: target.day,
      time: entry ? clockOf(entry.startedAt, timeZone) : '09:00',
      duration: entry ? hhmm(entry.seconds) : '',
      note: entry?.note ?? '',
      remaining: '',
    });
    fetchRemaining(issueKey);
  };

  const duplicate = (entry: Entry) => {
    setEditing(null);
    setForm({
      issueKey: entry.issueKey,
      iconUrl: issues?.[entry.issueKey]?.iconUrl ?? '',
      date: target.day,
      time: clockOf(entry.startedAt, timeZone),
      duration: hhmm(entry.seconds),
      note: entry.note,
      remaining: '',
    });
    fetchRemaining(entry.issueKey);
  };

  const adjustDuration = (deltaSeconds: number) => {
    const next = Math.max(0, parseDuration(form.duration) + deltaSeconds);
    setForm((f) => ({ ...f, duration: hhmm(next) }));
  };

  const field = (name: keyof typeof form, label: string, type = 'text') => (
    <label>
      {label}
      <input
        type={type}
        value={form[name]}
        onChange={(e) => setForm({ ...form, [name]: e.target.value })}
      />
    </label>
  );

  const openIssue = (issueKey: string) => {
    router.open(`/browse/${issueKey}`);
  };

  const save = async () => {
    setValidationError('');
    if (!form.issueKey.trim()) return setValidationError('Pick an issue before saving.');
    // Mirrors the backend's own MIN_SECONDS (src/timer.ts) — checked here first so a missing
    // time spent shows a plain message instead of a round trip and a generic server error.
    if (parseDuration(form.duration) < 60) return setValidationError('Enter a time spent of at least 1 minute.');
    const worklog = {
      issueKey: form.issueKey.trim().toUpperCase(),
      worklogId: editing?.id,
      originalIssueKey: editing && editing.issueKey !== form.issueKey.trim().toUpperCase() ? editing.issueKey : undefined,
      startedAt: zonedToUtc(form.date, form.time, timeZone),
      seconds: parseDuration(form.duration),
      note: form.note.trim(),
      remainingSeconds: form.remaining.trim() ? parseDuration(form.remaining) : undefined,
    };
    if (await call('saveWorklog', { worklog })) onSaved();
  };

  const remove = async (entry: Entry) => {
    if (confirmId !== entry.id) return setConfirmId(entry.id);
    if (await call('deleteWorklog', { issueKey: entry.issueKey, worklogId: entry.id })) onSaved();
  };

  const dayTotal = hhmm(
    target.entries.filter((e) => e.id !== editing?.id).reduce((sum, e) => sum + e.seconds, 0) + (parseDuration(form.duration) || 0),
  );

  return (
    <div className="overlay">
      <div className="dialog">
        <h3>{editing === undefined ? 'Worklogs' : editing ? 'Edit worklog' : 'Add worklog'}</h3>
        {editing === undefined ? (
          <>
            <table className="worklogs">
              <thead>
                <tr><th>Key</th><th>Issue</th><th>Comment</th><th>Time spent</th><th /></tr>
              </thead>
              <tbody>
                {target.entries.map((entry) => (
                  <tr key={entry.id}>
                    <td className="key">
                      <a
                        href={siteUrl ? `${siteUrl}/browse/${entry.issueKey}` : undefined}
                        onClick={(e) => { e.preventDefault(); openIssue(entry.issueKey); }}
                      >
                        {issues?.[entry.issueKey]?.iconUrl ? (
                          <img src={issues[entry.issueKey].iconUrl} width={14} height={14} alt="" />
                        ) : (
                          <BookmarkIcon />
                        )}{' '}
                        {entry.issueKey}
                      </a>
                    </td>
                    <td>{issues?.[entry.issueKey]?.summary ?? ''}</td>
                    <td>{entry.note}</td>
                    <td>{hhmm(entry.seconds)}</td>
                    <td className="actions">
                      <RowMenu
                        confirming={confirmId === entry.id}
                        onEdit={() => edit(entry)}
                        onDelete={() => remove(entry)}
                        onDuplicate={() => duplicate(entry)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="primary" onClick={() => edit(null)}>Add worklog</button>
          </>
        ) : (
          <>
            {!editing && <p className="hint">This is logged under your own name{target.entries.some((e) => e.authorId !== me) ? ', not the person in this row' : ''}.</p>}
            <IssuePicker
              meta={meta}
              value={form.issueKey}
              iconUrl={form.iconUrl}
              onSelect={(issueKey, iconUrl) => {
                setForm((f) => ({ ...f, issueKey, iconUrl: iconUrl ?? '' }));
                fetchRemaining(issueKey);
              }}
            />
            <div className="toolbar">
              <label style={{ flex: 1 }}>
                Time spent
                <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} />
              </label>
              <label style={{ flex: 1 }}>
                Remaining time
                <input value={form.remaining} onChange={(e) => setForm({ ...form, remaining: e.target.value })} />
              </label>
            </div>
            <div className="toolbar" style={{ marginTop: -4 }}>
              {DURATION_STEPS.map(([label, delta]) => (
                <button key={label} type="button" className="link" onClick={() => adjustDuration(delta)}>{label}</button>
              ))}
            </div>
            {field('note', 'Description')}
            <div className="toolbar">
              {field('date', 'Date', 'date')}
              {field('time', 'Start time', 'time')}
            </div>
            <p className="hint">You will have {dayTotal} reported for {form.date}.</p>
            <button className="primary" disabled={busy} onClick={save}>Save</button>
          </>
        )}
        <button onClick={onClose}>{editing === undefined ? 'Close' : 'Cancel'}</button>
        {(validationError || error) && <p className="error">{validationError || error}</p>}
      </div>
    </div>
  );
}
