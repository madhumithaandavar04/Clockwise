import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

interface Props {
  label?: ReactNode;
  variant?: 'pill' | 'add' | 'ellipsis';
  panelClassName?: string;
  /** Anchors the panel to the viewport instead of its trigger, flipping up/left to stay on screen — for a trigger near the edge of a scrollable container (e.g. a dialog row's "..." menu), which a plain CSS anchor would get clipped or overlap siblings for. Leave unset for an ordinary toolbar/filter popover. */
  fixed?: boolean;
  /** Replaces the default trigger button entirely, for a field-like trigger (the Issue picker). */
  renderTrigger?: (toggle: () => void, open: boolean) => ReactNode;
  children: (close: () => void) => ReactNode;
}

const TRIGGER_CLASS = { pill: 'pill-btn', add: 'add-btn', ellipsis: 'icon-btn' };

/** A pill (or circular "+", or "···") button that opens a positioned popover, closed by its own Cancel/Apply or by clicking outside. */
export function Popover({ label, variant = 'pill', panelClassName, fixed, renderTrigger, children }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({});
  const close = () => setOpen(false);
  const toggle = () => setOpen((o) => !o);

  useLayoutEffect(() => {
    if (!fixed || !open || !wrapRef.current || !panelRef.current) return;
    const trigger = wrapRef.current.getBoundingClientRect();
    const panel = panelRef.current.getBoundingClientRect();
    const openUp = trigger.bottom + panel.height + 6 > window.innerHeight && trigger.top - panel.height - 6 > 0;
    const openLeft = trigger.left + panel.width > window.innerWidth;
    setStyle({
      position: 'fixed',
      ...(openUp ? { bottom: window.innerHeight - trigger.top + 6 } : { top: trigger.bottom + 6 }),
      ...(openLeft ? { right: window.innerWidth - trigger.right } : { left: trigger.left }),
    });
  }, [open, fixed]);

  return (
    <span className="popover-wrap" ref={wrapRef}>
      {renderTrigger ? renderTrigger(toggle, open) : (
        <button type="button" className={TRIGGER_CLASS[variant]} onClick={toggle}>{label}</button>
      )}
      {open && (
        <>
          <div className="popover-backdrop" onClick={close} />
          <div ref={panelRef} className={['popover', panelClassName].filter(Boolean).join(' ')} style={fixed ? style : undefined}>{children(close)}</div>
        </>
      )}
    </span>
  );
}
