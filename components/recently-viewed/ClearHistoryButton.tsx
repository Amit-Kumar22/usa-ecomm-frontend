'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useRecentlyViewed } from '../../context/RecentlyViewedContext';
import { useBodyScrollLock } from '../../hooks/use-body-scroll-lock';

export default function ClearHistoryButton() {
  const { clear } = useRecentlyViewed();
  const { notify } = useCart();
  const [open, setOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState('');
  const clearingRef = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  useBodyScrollLock(open);

  const close = () => {
    if (clearingRef.current) return;
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || clearingRef.current) return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const confirm = async () => {
    if (clearingRef.current) return;
    clearingRef.current = true;
    setClearing(true);
    setError('');
    try {
      await clear();
      setOpen(false);
      notify('Recently viewed history cleared successfully.');
    } catch {
      setError('We couldn’t clear your history. Please try again.');
    } finally {
      clearingRef.current = false;
      setClearing(false);
    }
  };

  return (
    <>
      <button ref={triggerRef} type="button" className="recently-viewed-clear" onClick={() => { setError(''); setOpen(true); }}>
        Clear History
      </button>
      {open && (
        <div className="modal-backdrop address-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) close();
        }}>
          <div className="confirm-box address-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="clear-history-title" aria-describedby="clear-history-text">
            <span className="address-delete-icon"><Trash2 size={22} aria-hidden="true" /></span>
            <h3 id="clear-history-title">Clear recently viewed products?</h3>
            <p id="clear-history-text" className="muted">This removes every product from your recently viewed list. You can’t undo it.</p>
            {error && <div className="auth-error address-modal-error" role="alert"><AlertTriangle size={15} aria-hidden="true" /> {error}</div>}
            <div className="address-form-actions">
              <button ref={cancelRef} type="button" className="btn ghost" onClick={close} disabled={clearing}>Cancel</button>
              <button type="button" className="btn danger" onClick={() => void confirm()} disabled={clearing}>
                {clearing ? <><Loader2 className="spin" size={15} aria-hidden="true" /> Clearing...</> : 'Clear History'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
