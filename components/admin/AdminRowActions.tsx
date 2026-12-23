'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Eye, MoreVertical } from 'lucide-react';

/** One entry of the ⋮ menu. Hidden entries are left out; disabled ones are shown but cannot be chosen. */
export interface RowActionItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  /** Navigates instead of calling onClick. */
  href?: string;
  danger?: boolean;
  disabled?: boolean;
  /** Tooltip, e.g. why the action is disabled. */
  title?: string;
  hidden?: boolean;
}

/** The View button, kept outside the menu. */
export interface RowViewAction {
  onClick?: () => void;
  href?: string;
  title?: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

interface AdminRowActionsProps {
  view?: RowViewAction | null;
  items: RowActionItem[];
  /** Accessible name of the ⋮ button, e.g. "More actions for ORD-1001". */
  menuLabel?: string;
  className?: string;
  style?: React.CSSProperties;
}

const MENU_GAP = 4;
const VIEWPORT_MARGIN = 8;

/**
 * Admin table action cell: View stays visible, every other action sits in a ⋮ menu.
 * The menu is rendered in a portal with fixed positioning, so scrolling table
 * wrappers (overflow: auto) cannot clip it; it flips upwards near the bottom.
 */
export default function AdminRowActions({ view, items, menuLabel = 'More actions', className, style }: AdminRowActionsProps) {
  const visible = items.filter((item) => !item.hidden);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Place the menu under the trigger, right-aligned; above it if there is no room below.
  useLayoutEffect(() => {
    if (!open) return;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    const rect = trigger.getBoundingClientRect();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    let top = rect.bottom + MENU_GAP;
    if (top + height > window.innerHeight - VIEWPORT_MARGIN && rect.top - MENU_GAP - height >= VIEWPORT_MARGIN) {
      top = rect.top - MENU_GAP - height;
    }
    let left = rect.right - width;
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, window.innerWidth - width - VIEWPORT_MARGIN));
    setPosition({ top, left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close(true);
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      const entries = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? []);
      if (entries.length === 0) return;
      event.preventDefault();
      const index = entries.indexOf(document.activeElement as HTMLElement);
      const next = event.key === 'ArrowDown' ? (index + 1) % entries.length : (index - 1 + entries.length) % entries.length;
      entries[next].focus();
    };
    // The menu is fixed to the viewport, so it closes when anything scrolls or resizes.
    const onScroll = (event: Event) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      close();
    };
    const onResize = () => close();
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, close]);

  // Focus the first action once the menu is placed, for keyboard users.
  useEffect(() => {
    if (!open || !position) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
  }, [open, position]);

  const choose = (item: RowActionItem) => {
    if (item.disabled) return;
    close();
    item.onClick?.();
  };

  const viewIcon = view?.icon ?? <Eye size={14} />;

  return (
    <div className={`row-actions admin-row-actions ${className ?? ''}`} style={style}>
      {view && (view.href && !view.disabled ? (
        <Link className="icon-btn" href={view.href} title={view.title ?? 'View details'} aria-label={view.ariaLabel ?? view.title ?? 'View details'}>
          {viewIcon}
        </Link>
      ) : (
        <button
          type="button"
          className="icon-btn"
          onClick={view.onClick}
          disabled={view.disabled}
          title={view.title ?? 'View details'}
          aria-label={view.ariaLabel ?? view.title ?? 'View details'}
        >
          {viewIcon}
        </button>
      ))}

      {visible.length > 0 && (
        <button
          ref={triggerRef}
          type="button"
          className={`icon-btn row-action-trigger${open ? ' is-open' : ''}`}
          onClick={() => (open ? close() : setOpen(true))}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={menuLabel}
          title="More actions"
        >
          <MoreVertical size={15} />
        </button>
      )}

      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          className="row-action-menu"
          role="menu"
          aria-label={menuLabel}
          style={{ top: position?.top ?? 0, left: position?.left ?? 0, visibility: position ? 'visible' : 'hidden' }}
        >
          {visible.map((item) => {
            const content = (
              <>
                {item.icon && <span className="row-action-menu-icon" aria-hidden="true">{item.icon}</span>}
                <span>{item.label}</span>
              </>
            );
            const itemClass = `row-action-menu-item${item.danger ? ' is-danger' : ''}`;
            if (item.href && !item.disabled) {
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  role="menuitem"
                  className={itemClass}
                  title={item.title}
                  onClick={() => close()}
                >
                  {content}
                </Link>
              );
            }
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={itemClass}
                aria-disabled={item.disabled || undefined}
                disabled={item.disabled}
                title={item.title}
                onClick={() => choose(item)}
              >
                {content}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}
