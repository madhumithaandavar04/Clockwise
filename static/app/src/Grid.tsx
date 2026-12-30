import { Fragment, useState, type ReactNode } from 'react';
import { router } from '@forge/bridge';
import { colorFor, initials } from './avatar';
import { total, type Row } from './report';
import { dayOf } from './time';
import type { Entry } from '../../../src/types';

export interface CellTarget {
  day: string;
  issueKey?: string;
  entries: Entry[];
  /** Prefills a brand-new entry's fields (used by "Duplicate"); only applies when entries is empty. */
  template?: Entry;
}

export interface Column {
  key: string;
  label: ReactNode;
  className?: string;
  /** Calendar days (YYYY-MM-DD) this column covers, used to bucket entries and to pick a default day to add a worklog on. */
  days: string[];
}

interface Props {
  rows: Row[];
  entries: Entry[];
  columns: Column[];
  timeZone: string;
  format: (seconds: number) => string;
  onOpen: (target: CellTarget) => void;
  /** Expected-hours row, in seconds per column plus its total; omit to hide the row. */
  expected?: { perColumn: number[]; total: number };
  /** The Jira site's base URL, to link issue rows straight to the ticket. Omitted while it's still loading. */
  siteUrl?: string;
  /** Nesting depths (0 = top level) whose rows are people, so they get a colored avatar next to their name. */
  userDepths?: number[];
}

export function Grid({ rows, entries, columns, timeZone, format, onOpen, expected, siteUrl, userDepths }: Props) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const inColumn = (list: Entry[], column: Column) =>
    list.filter((entry) => column.days.includes(dayOf(entry.startedAt, timeZone)));
  const estimate = (seconds?: number | null) => (seconds == null ? '' : format(seconds));

  const toggle = (id: string) => {
    const next = new Set(closed);
    if (!next.delete(id)) next.add(id);
    setClosed(next);
  };

  const renderRow = (row: Row, depth: number, path: string) => {
    const id = `${path}/${row.id}`;
    return (
      <Fragment key={id}>
        <tr>
          <td className="label" style={{ paddingLeft: 8 + depth * 20 }}>
            {row.children.length > 0 && (
              <button className="link" onClick={() => toggle(id)}>{closed.has(id) ? '▸' : '▾'}</button>
            )}
            {userDepths?.includes(depth) && (
              <span className="avatar" style={{ background: colorFor(row.id), color: '#fff' }}>{initials(row.label)}</span>
            )}
            {row.issue ? (
              <a
                href={siteUrl ? `${siteUrl}/browse/${row.issue.key}` : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  router.open(`/browse/${row.issue!.key}`);
                }}
              >
                {row.label}
              </a>
            ) : (
              row.label
            )}
          </td>
          <td>{estimate(row.issue?.originalEstimate)}</td>
          <td>{estimate(row.issue?.remainingEstimate)}</td>
          <td>
            <button
              className={row.entries.length ? 'link' : 'link zero'}
              onClick={() => onOpen({ day: columns[0]?.days[0] ?? '', issueKey: row.issue?.key, entries: row.entries })}
            >
              <b>{format(total(row.entries))}</b>
            </button>
          </td>
          {columns.map((column) => {
            const list = inColumn(row.entries, column);
            return (
              <td key={column.key} className={column.className}>
                <button
                  className={list.length ? 'link' : 'link zero'}
                  onClick={() => onOpen({ day: column.days[0], issueKey: row.issue?.key, entries: list })}
                >
                  {format(total(list))}
                </button>
              </td>
            );
          })}
        </tr>
        {!closed.has(id) && row.children.map((child) => renderRow(child, depth + 1, id))}
      </Fragment>
    );
  };

  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            <th className="label">Name</th>
            <th>Estimate</th>
            <th>Remaining</th>
            <th>Σ</th>
            {columns.map((column) => (
              <th key={column.key} className={column.className}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>{rows.map((row) => renderRow(row, 0, ''))}</tbody>
        <tfoot>
          <tr>
            <td className="label">Total</td>
            <td />
            <td />
            <td>
              <button className={entries.length ? 'link' : 'link zero'} onClick={() => onOpen({ day: columns[0]?.days[0] ?? '', entries })}>
                <b>{format(total(entries))}</b>
              </button>
            </td>
            {columns.map((column) => {
              const list = inColumn(entries, column);
              return (
                <td key={column.key}>
                  <button className={list.length ? 'link' : 'link zero'} onClick={() => onOpen({ day: column.days[0], entries: list })}>
                    <b>{format(total(list))}</b>
                  </button>
                </td>
              );
            })}
          </tr>
          {expected && (
            <tr className="expected">
              <td className="label">Expected</td>
              <td />
              <td />
              <td>{format(expected.total)}</td>
              {columns.map((column, i) => <td key={column.key}>{format(expected.perColumn[i])}</td>)}
            </tr>
          )}
        </tfoot>
      </table>
    </div>
  );
}
