'use client';

import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useBodyScrollLock } from '../../hooks/use-body-scroll-lock';

interface Props {
  title: string;
  /** A request is running: the dialog stays open. */
  busy?: boolean;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled)';

/** Compact dialog for subscribing and for confirming changes. Keeps keyboard focus inside while open. */
export default function SubscriptionDialog({ title, busy = false, onClose, children, footer }: Props) {
  useBodyScrollLock(true);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    boxRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' && !busy) { event.stopPropagation(); onClose(); return; }
    if (event.key !== 'Tab') return;
    const items = Array.from(boxRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (items.length === 0) { event.preventDefault(); return; }
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.shiftKey ? at <= 0 : at === items.length - 1) {
      event.preventDefault();
      items[event.shiftKey ? items.length - 1 : 0].focus();
    }
  };

  return (
    <div className="sbx-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <div ref={boxRef} className="sbx-dialog" role="dialog" aria-modal="true" aria-labelledby="sbx-dialog-title" tabIndex={-1} onKeyDown={onKeyDown}>
        <header>
          <h2 id="sbx-dialog-title">{title}</h2>
          <button type="button" className="sbx-dialog-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={16} /></button>
        </header>
        <div className="sbx-dialog-body">{children}</div>
        <div className="sbx-dialog-foot">{footer}</div>
      </div>
    </div>
  );
}
