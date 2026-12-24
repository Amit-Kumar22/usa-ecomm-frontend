'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { CURRENCIES, type CurrencyCode } from '../../lib/currency';

const VIEWPORT_MARGIN = 8;

/** Navbar currency picker: changes how prices are shown, never what is charged. */
export default function CurrencySelector() {
  const { currency, option, setCurrency } = useCurrency();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuShift, setMenuShift] = useState(0);
  const shiftRef = useRef(0);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  // The menu is right-aligned to the button; on narrow screens shift it so it stays on screen.
  const positionMenu = useCallback(() => {
    const menu = menuRef.current;
    if (!menu) return;
    // Measure the unshifted position: the current shift is already applied.
    const rect = menu.getBoundingClientRect();
    const left = rect.left - shiftRef.current;
    const right = rect.right - shiftRef.current;
    const viewportWidth = document.documentElement.clientWidth;
    let shift = 0;
    if (left < VIEWPORT_MARGIN) shift = VIEWPORT_MARGIN - left;
    else if (right > viewportWidth - VIEWPORT_MARGIN) shift = viewportWidth - VIEWPORT_MARGIN - right;
    shiftRef.current = Math.round(shift);
    setMenuShift(shiftRef.current);
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      shiftRef.current = 0;
      setMenuShift(0);
      return;
    }
    positionMenu();
    window.addEventListener('resize', positionMenu);
    return () => window.removeEventListener('resize', positionMenu);
  }, [open, positionMenu]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
      if (items.length === 0) return;
      event.preventDefault();
      const index = items.indexOf(document.activeElement as HTMLElement);
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(index + step + items.length) % items.length]?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  const choose = (code: CurrencyCode) => {
    setCurrency(code);
    close(true);
  };

  return (
    <div className="currency-selector" ref={wrapperRef}>
      <button
        ref={triggerRef}
        type="button"
        className="currency-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Currency: ${option.name}. Change currency`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="currency-trigger-symbol" aria-hidden>{option.symbol}</span>
        <span className="currency-trigger-code">{option.code}</span>
        <ChevronDown size={14} className={`currency-trigger-arrow${open ? ' open' : ''}`} aria-hidden />
      </button>
      {open && (
        <div
          ref={menuRef}
          className="currency-menu"
          style={menuShift ? { right: -menuShift } : undefined}
        >
          <p className="currency-menu-title">Display currency</p>
          <ul ref={listRef} role="listbox" aria-label="Display currency">
            {CURRENCIES.map((c) => {
              const selected = c.code === currency;
              return (
                <li
                  key={c.code}
                  role="option"
                  aria-selected={selected}
                  tabIndex={-1}
                  title={c.name}
                  aria-label={`${c.code}, ${c.name}, ${c.country}`}
                  className={`currency-option${selected ? ' selected' : ''}`}
                  onClick={() => choose(c.code)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      choose(c.code);
                    }
                  }}
                >
                  <span className="currency-option-symbol" aria-hidden>{c.symbol}</span>
                  <span className="currency-option-text">
                    <b>{c.code}</b>
                    <small>{c.country}</small>
                  </span>
                  {selected && <Check size={15} className="currency-option-check" aria-hidden />}
                </li>
              );
            })}
          </ul>
          <p className="currency-menu-note">Orders are charged in USD.</p>
        </div>
      )}
    </div>
  );
}
