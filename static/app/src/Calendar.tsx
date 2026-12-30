import type { CellTarget } from './Grid';
import { total } from './report';
import { clockOf, dayClass, dayOf, hhmm, weekday } from './time';
import type { Entry } from '../../../src/types';

interface Props {
  entries: Entry[];
  days: string[];
  timeZone: string;
  onOpen: (target: CellTarget) => void;
}

export function Calendar({ entries, days, timeZone, onOpen }: Props) {
  const offset = (weekday(days[0]) + 6) % 7;
  return (
    <div className="calendar">
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name) => <b key={name}>{name}</b>)}
      {Array.from({ length: offset }, (_, i) => <span key={i} />)}
      {days.map((day) => {
        const list = entries
          .filter((entry) => dayOf(entry.startedAt, timeZone) === day)
          .sort((a, b) => a.startedAt - b.startedAt);
        return (
          <div key={day} className={`day ${dayClass(day, timeZone)}`}>
            <div className="day-head">
              <span>{day.slice(5)}</span>
              <span>{hhmm(total(list))}</span>
              <button className="link" title="Add worklog" onClick={() => onOpen({ day, entries: [] })}>+</button>
            </div>
            {list.map((entry) => (
              <button key={entry.id} className="chip" onClick={() => onOpen({ day, issueKey: entry.issueKey, entries: [entry] })}>
                {clockOf(entry.startedAt, timeZone)} {entry.issueKey} · {hhmm(entry.seconds)}
                <br />
                {entry.author}
              </button>
            ))}
          </div>
        );
      })}
    </div>
  );
}
