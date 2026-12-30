import { useEffect, useState } from 'react';
import { useInvoke } from './useInvoke';
import type { SettingsData } from '../../../src/types';

export function SettingsPage() {
  const { call, error, busy } = useInvoke();
  const [data, setData] = useState<SettingsData>();
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    call<SettingsData>('getSettings').then((next) => next && setData(next));
  }, []);

  if (!data) return error ? <p className="error">{error}</p> : <p>Loading…</p>;

  const update = (patch: Partial<SettingsData>) => {
    setData({ ...data, ...patch });
    setSaved(false);
  };

  const toggle = (id: string) =>
    update({
      startStatusIds: data.startStatusIds.includes(id)
        ? data.startStatusIds.filter((item) => item !== id)
        : [...data.startStatusIds, id],
    });

  const save = async () => {
    const { startStatusIds, maxAutoHours, workDayHours } = data;
    setSaved(Boolean(await call('saveSettings', { settings: { startStatusIds, maxAutoHours, workDayHours } })));
  };

  return (
    <div className="page">
      <div className="card">
        <h3>Automatic timer</h3>
        <p>The assignee's timer starts when an issue enters a ticked status and stops when it leaves. Tick nothing to turn this off.</p>
        {data.statuses.map((status) => (
          <label key={status.id} className="check">
            <input type="checkbox" checked={data.startStatusIds.includes(status.id)} onChange={() => toggle(status.id)} />
            {status.name}
          </label>
        ))}
        <label className="hours">
          Most hours one automatic entry can log
          <input type="number" min={1} max={24} value={data.maxAutoHours} onChange={(e) => update({ maxAutoHours: Number(e.target.value) })} />
        </label>

        <h3>Timesheet</h3>
        <label className="hours">
          Expected hours on a workday (used for the Timesheet's "Expected" row)
          <input type="number" min={0} max={24} value={data.workDayHours} onChange={(e) => update({ workDayHours: Number(e.target.value) })} />
        </label>
        <button className="primary" disabled={busy} onClick={save}>Save</button>
        {saved && <span> Saved.</span>}
        {error && <p className="error">{error}</p>}
      </div>
    </div>
  );
}
