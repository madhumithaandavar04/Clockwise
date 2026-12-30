import { useEffect, useState } from 'react';
import { hhmm } from './time';

/** Ticks once a second and renders the time since `since`, in the same hh:mm form as logged entries. */
export function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  return <>{hhmm(Math.max(0, Math.floor((now - since) / 1000)))}</>;
}
