/** Small line icons matching Clockwork's toolbar chrome, sized to sit inline with pill text. */
const base = { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export function CalendarIcon() {
  return (
    <svg {...base}>
      <rect x="1.5" y="3" width="13" height="11.5" rx="1.5" />
      <path d="M1.5 6.5h13" />
      <path d="M4.5 1.5v3M11.5 1.5v3" />
    </svg>
  );
}

export function FolderIcon() {
  return (
    <svg {...base}>
      <path d="M1.5 4.5a1 1 0 0 1 1-1h3.2l1.3 1.6h6.5a1 1 0 0 1 1 1v6.9a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z" />
    </svg>
  );
}

export function GlobeIcon() {
  return (
    <svg {...base}>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M1.5 8h13" />
      <path d="M8 1.5c2.2 1.9 2.2 11.1 0 13M8 1.5c-2.2 1.9-2.2 11.1 0 13" />
    </svg>
  );
}

/** A small filled ribbon, standing in for Jira's own per-type issue icon next to a key. */
export function BookmarkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="#36b37e">
      <path d="M3 1.5h10a1 1 0 0 1 1 1V15l-6-3.2L2 15V2.5a1 1 0 0 1 1-1z" />
    </svg>
  );
}
