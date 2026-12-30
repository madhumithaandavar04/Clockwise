import { useState } from 'react';
import { Popover } from './Popover';
import { FolderIcon } from './icons';

interface Props {
  options: { key: string; name: string }[];
  selected: string[];
  onApply: (selected: string[]) => void;
}

function Content({ options, selected, onApply, onCancel }: Props & { onCancel: () => void }) {
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState(selected);
  const matches = options.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()) || p.key.toLowerCase().includes(query.toLowerCase()));

  const toggle = (key: string) =>
    setPending(pending.includes(key) ? pending.filter((k) => k !== key) : [...pending, key]);

  return (
    <>
      <label className="search">
        <input placeholder="Type to search" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
      </label>
      <div className="checklist">
        {matches.map((p) => (
          <label key={p.key} className="check">
            <input type="checkbox" checked={pending.includes(p.key)} onChange={() => toggle(p.key)} />
            {p.name}
          </label>
        ))}
        {!matches.length && <p className="hint">No projects match.</p>}
      </div>
      <div className="popover-actions">
        <button className="primary" onClick={() => onApply(pending)}>Apply</button>
        <button onClick={onCancel}>Cancel</button>
      </div>
    </>
  );
}

export function ProjectsPicker({ options, selected, onApply }: Props) {
  const label = (
    <><FolderIcon /> Projects <span className="badge">{selected.length ? selected.length : 'all'}</span></>
  );
  return (
    <Popover label={label}>
      {(close) => (
        <Content
          options={options}
          selected={selected}
          onApply={(next) => { onApply(next); close(); }}
          onCancel={close}
        />
      )}
    </Popover>
  );
}
