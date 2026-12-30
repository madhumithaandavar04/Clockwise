import { useEffect, useMemo, useState } from 'react';
import { colorFor, initials } from './avatar';
import type { CellTarget } from './Grid';
import { Elapsed } from './Elapsed';
import { total } from './report';
import { clockOf, dayOf, hhmm } from './time';
import { useInvoke } from './useInvoke';
import { WorklogDialog } from './WorklogDialog';
import type { Entry, Meta, TimerState } from '../../../src/types';

const PAGE_SIZE = 5;

export function TimerPanel() {
  const { call, error, busy } = useInvoke();
  const [state, setState] = useState<TimerState>();
  const [note, setNote] = useState('');
  const [history, setHistory] = useState<Entry[]>();
  const [hidden, setHidden] = useState(true);
  const [pages, setPages] = useState<Record<string, number>>({});
  const [target, setTarget] = useState<CellTarget>();
  const [meta, setMeta] = useState<Meta>();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const message = error && <p className="error">{error}</p>;

  const run = async (action: string, payload?: Record<string, unknown>) => {
    const next = await call<TimerState>(action, payload);
    if (next) setState(next);
    return next;
  };

  const loadHistory = async () => {
    const next = await call<Entry[]>('getIssueWorklogs');
    if (next) setHistory(next);
  };

  useEffect(() => {
    run('getState');
    loadHistory();
    call<Meta>('getMeta', {}).then((next) => next && setMeta(next));
  }, []);

  const groups = useMemo(() => {
    const byAuthor = new Map<string, { authorId: string; author: string; entries: Entry[] }>();
    for (const entry of history ?? []) {
      const group = byAuthor.get(entry.authorId) ?? { authorId: entry.authorId, author: entry.author, entries: [] };
      group.entries.push(entry);
      byAuthor.set(entry.authorId, group);
    }
    return [...byAuthor.values()]
      .map((group) => ({ ...group, entries: [...group.entries].sort((a, b) => b.startedAt - a.startedAt) }))
      .sort((a, b) => total(b.entries) - total(a.entries));
  }, [history]);

  if (!state) return message || <p>Loading…</p>;

  const { timer, issueKey } = state;

  const toggle = async () => {
    if (runningHere) {
      if (await run('stop', { note })) {
        setNote('');
        loadHistory();
      }
    } else if (!timer) {
      run('start');
    }
  };

  const restart = (entry: Entry) => {
    setNote(entry.note);
    run('start');
  };

  const editTarget = (entry: Entry): CellTarget => ({ day: dayOf(entry.startedAt, timeZone), issueKey, entries: [entry] });
  const addTarget = (): CellTarget => ({ day: dayOf(Date.now(), timeZone), issueKey, entries: [] });
  const duplicateTarget = (entry: Entry): CellTarget => ({ day: dayOf(Date.now(), timeZone), issueKey, entries: [], template: entry });

  const pageOf = (authorId: string, entries: Entry[]) => {
    const page = pages[authorId] ?? 1;
    return entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  };

  const setPage = (authorId: string, page: number) => setPages({ ...pages, [authorId]: page });

  const runningHere = timer && timer.issueKey === issueKey;

  return (
    <>
      {timer?.issueKey !== issueKey && timer && <p>Your timer is running on <b>{timer.issueKey}</b>.</p>}
      {timer?.auto && <p>Started automatically by a status change.</p>}

      <div className="toolbar">
        <button
          className="link"
          disabled={busy || (Boolean(timer) && !runningHere)}
          onClick={toggle}
        >
          {runningHere ? '■' : '▶'}
        </button>
        <button className="link" onClick={() => setTarget(addTarget())}>+</button>
        <span><b>{hhmm(total(history ?? []))}</b> logged</span>
      </div>
      {message}

      {runningHere && (
        <div className="entry live-row">
          <span className="avatar" style={{ background: colorFor(meta?.me ?? issueKey), color: '#fff' }} />
          <span><Elapsed since={timer.startedAt} /></span>
          <input
            placeholder="Running timer — click to add description"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <span className="hint">{dayOf(timer.startedAt, timeZone)} {clockOf(timer.startedAt, timeZone)}</span>
          <button className="link" title="Discard" disabled={busy} onClick={() => run('discard')}>✕</button>
        </div>
      )}

      <button className="link" onClick={() => setHidden(!hidden)}>
        {hidden ? `Show worklogs (${history?.length ?? 0})` : 'Hide worklogs'}
      </button>

      {!hidden && groups.map((group) => {
        const page = pages[group.authorId] ?? 1;
        const pageCount = Math.max(1, Math.ceil(group.entries.length / PAGE_SIZE));
        return (
          <div key={group.authorId} style={{ marginTop: 8 }}>
            <div className="group-head">
              <span className="avatar" style={{ background: colorFor(group.authorId), color: '#fff' }}>{initials(group.author)}</span>
              <b>{group.author}</b> — {hhmm(total(group.entries))}
            </div>
            {pageOf(group.authorId, group.entries).map((entry) => (
              <div className="entry" key={entry.id}>
                <span>
                  {dayOf(entry.startedAt, timeZone)} {clockOf(entry.startedAt, timeZone)} · {hhmm(entry.seconds)}
                  {entry.note && <em> {entry.note}</em>}
                </span>
                <button className="link" disabled={busy} onClick={() => restart(entry)}>Restart</button>
                <button className="link" onClick={() => setTarget(editTarget(entry))}>Edit</button>
                <button className="link" onClick={() => setTarget(duplicateTarget(entry))}>Duplicate</button>
              </div>
            ))}
            {pageCount > 1 && (
              <div className="pager">
                <button className="link" disabled={page <= 1} onClick={() => setPage(group.authorId, page - 1)}>‹</button>
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => (
                  <button key={n} className={n === page ? 'link active' : 'link'} onClick={() => setPage(group.authorId, n)}>{n}</button>
                ))}
                <button className="link" disabled={page >= pageCount} onClick={() => setPage(group.authorId, page + 1)}>›</button>
              </div>
            )}
          </div>
        );
      })}

      {target && meta && (
        <WorklogDialog
          target={target}
          me={meta.me}
          meta={meta}
          timeZone={timeZone}
          onClose={() => setTarget(undefined)}
          onSaved={() => {
            setTarget(undefined);
            loadHistory();
          }}
        />
      )}
    </>
  );
}
