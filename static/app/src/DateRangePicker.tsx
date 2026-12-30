import { useState } from 'react';
import { Popover } from './Popover';
import { CalendarIcon } from './icons';
import { addDays, dayOf, weekday } from './time';

interface Props {
  from: string;
  to: string;
  timeZone: string;
  presets: Record<string, [string, string]>;
  onApply: (from: string, to: string) => void;
}

const addMonths = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};

const monthTitle = (month: string) =>
  new Date(`${month}-01`).toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Calendar days for one month, in Sun-Sat weeks, padded with null outside the month. */
function monthWeeks(month: string): (string | null)[] {
  const first = `${month}-01`;
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const days = Array.from({ length: count }, (_, i) => addDays(first, i));
  const leading = weekday(first);
  return [...Array(leading).fill(null), ...days];
}

function MonthCalendar({
  month, from, to, today, onNav, onPick,
}: {
  month: string; from: string; to: string; today: string; onNav: (delta: number) => void; onPick: (day: string) => void;
}) {
  return (
    <div className="cal-month">
      <div className="cal-nav">
        <button type="button" className="link" onClick={() => onNav(-12)}>«</button>
        <button type="button" className="link" onClick={() => onNav(-1)}>‹</button>
        <span>{monthTitle(month)}</span>
        <button type="button" className="link" onClick={() => onNav(1)}>›</button>
        <button type="button" className="link" onClick={() => onNav(12)}>»</button>
      </div>
      <div className="cal-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <b key={d}>{d}</b>)}
        {monthWeeks(month).map((day, i) => {
          if (!day) return <span key={i} />;
          const inRange = day >= from && day <= to;
          const endpoint = day === from || day === to;
          const classes = ['cal-day', inRange && 'in-range', endpoint && 'endpoint', day === today && 'cal-today']
            .filter(Boolean).join(' ');
          return (
            <button type="button" key={day} className={classes} onClick={() => onPick(day)}>
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Content({ from, to, timeZone, presets, onApply, onCancel }: Props & { onCancel: () => void }) {
  const today = dayOf(Date.now(), timeZone);
  const [pending, setPending] = useState({ from, to });
  const [anchor, setAnchor] = useState<string | null>(null);
  const [leftMonth, setLeftMonth] = useState(from.slice(0, 7));
  const [rightMonth, setRightMonth] = useState(addMonths(from.slice(0, 7), 1));

  const pick = (day: string) => {
    if (!anchor) {
      setAnchor(day);
      setPending({ from: day, to: day });
    } else {
      setPending(day < anchor ? { from: day, to: anchor } : { from: anchor, to: day });
      setAnchor(null);
    }
  };

  const activePreset = Object.entries(presets).find(([, [f, t]]) => f === pending.from && t === pending.to)?.[0];

  return (
    <div className="date-picker">
      <div className="calendars">
        <MonthCalendar month={leftMonth} from={pending.from} to={pending.to} today={today} onNav={(d) => setLeftMonth(addMonths(leftMonth, d))} onPick={pick} />
        <MonthCalendar month={rightMonth} from={pending.from} to={pending.to} today={today} onNav={(d) => setRightMonth(addMonths(rightMonth, d))} onPick={pick} />
      </div>
      <div className="date-picker-side">
        <div className="presets-list">
          {Object.entries(presets).map(([name, [f, t]]) => (
            <button
              type="button"
              key={name}
              className={name === activePreset ? 'active' : ''}
              onClick={() => { setPending({ from: f, to: t }); setAnchor(null); }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="popover-actions">
          <button className="primary" onClick={() => onApply(pending.from, pending.to)}>Apply</button>
          <button onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export function DateRangePicker({ from, to, timeZone, presets, onApply }: Props) {
  const activeName = Object.entries(presets).find(([, [f, t]]) => f === from && t === to)?.[0];
  return (
    <Popover label={<><CalendarIcon /> {activeName ?? `${from} – ${to}`}</>} panelClassName="date-range-popover">
      {(close) => (
        <Content
          from={from}
          to={to}
          timeZone={timeZone}
          presets={presets}
          onApply={(f, t) => { onApply(f, t); close(); }}
          onCancel={close}
        />
      )}
    </Popover>
  );
}
