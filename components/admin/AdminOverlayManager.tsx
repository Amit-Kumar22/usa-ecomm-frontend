'use client';

import { useEffect } from 'react';

/*
 * Shared behaviour for every admin popup (modals, dialogs and side drawers).
 *
 * Admin popups are rendered by many components but all use one of two overlay
 * classes, so this watches the DOM instead of wrapping each one:
 *  - locks page scrolling while any popup is open, and restores it afterwards;
 *  - Escape closes the topmost popup by clicking its own dismiss control
 *    ([data-modal-close]), so busy/disabled states and cleanup logic still apply.
 *    Popups that handle Escape themselves carry no such control and are left alone;
 *  - never closes a popup from its backdrop: every click whose target is the backdrop
 *    itself is swallowed before React sees it. That covers deliberate outside clicks,
 *    text-selection drags that end outside the dialog, and clicks whose pressed element
 *    re-rendered or unmounted before mouseup (the browser then retargets the click to the
 *    backdrop). Popups close only via their own Close/Cancel controls, Escape, or after
 *    a successful submit;
 *  - moves focus into a popup when it opens and back to the trigger when it closes.
 */

const OVERLAY_SELECTOR = '.modal-backdrop, .payment-drawer-backdrop';
/** Full-page views that reuse the drawer markup; they are not popups. */
const DOCKED_VIEW_CLASSES = ['order-details-page-backdrop', 'issue-drawer-backdrop'];
const FOCUSABLE = 'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

function isPopup(el: Element): el is HTMLElement {
  return el instanceof HTMLElement
    && !DOCKED_VIEW_CLASSES.some((cls) => el.classList.contains(cls))
    && el.getClientRects().length > 0;
}

function openPopups(): HTMLElement[] {
  const root = document.querySelector('.admin-shell');
  if (!root) return [];
  return Array.from(root.querySelectorAll(OVERLAY_SELECTOR)).filter(isPopup);
}

/** The popup on top: highest z-index, then latest in the document. */
function topmostPopup(popups: HTMLElement[]): HTMLElement | null {
  let top: HTMLElement | null = null;
  let topZ = -Infinity;
  for (const el of popups) {
    const z = Number.parseInt(getComputedStyle(el).zIndex, 10) || 0;
    if (!top || z > topZ || (z === topZ && (top.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))) {
      top = el;
      topZ = z;
    }
  }
  return top;
}

/** The popup's own dismiss control, ignoring controls of popups nested inside it. */
function dismissControl(popup: HTMLElement): HTMLButtonElement | null {
  const candidates = popup.querySelectorAll<HTMLButtonElement>('[data-modal-close]');
  for (const button of Array.from(candidates)) {
    if (button.closest(OVERLAY_SELECTOR) === popup) return button;
  }
  return null;
}

export default function AdminOverlayManager() {
  useEffect(() => {
    const html = document.documentElement;
    let known = new Set<HTMLElement>();
    const returnFocus = new Map<HTMLElement, HTMLElement | null>();
    let frame = 0;

    const sync = () => {
      frame = 0;
      const popups = openPopups();
      const current = new Set(popups);

      if (popups.length > 0 && !html.classList.contains('admin-overlay-open')) {
        // Keep the layout from shifting when the scrollbar disappears.
        const scrollbar = window.innerWidth - html.clientWidth;
        html.style.setProperty('--admin-scrollbar-w', `${Math.max(0, scrollbar)}px`);
      }
      html.classList.toggle('admin-overlay-open', popups.length > 0);

      for (const popup of popups) {
        if (known.has(popup)) continue;
        // Newly opened: remember the trigger and move focus inside.
        const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        returnFocus.set(popup, active && !popup.contains(active) ? active : null);
        if (!active || !popup.contains(active)) {
          const dialog = popup.firstElementChild instanceof HTMLElement ? popup.firstElementChild : popup;
          if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');
          dialog.focus({ preventScroll: true });
        }
      }
      for (const popup of Array.from(known)) {
        if (current.has(popup)) continue;
        const target = returnFocus.get(popup);
        returnFocus.delete(popup);
        if (target && target.isConnected && popups.length === 0) target.focus({ preventScroll: true });
      }
      known = current;
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(sync);
    };

    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    sync();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return;
      const top = topmostPopup(openPopups());
      if (!top) return;
      const control = dismissControl(top);
      if (!control || control.disabled) return;
      event.preventDefault();
      control.click();
    };

    // Backdrop clicks never dismiss a popup. Listening on window (capture) runs before
    // React's root listeners, so the components' backdrop onClick handlers never fire.
    const onBackdropClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement) || !target.matches(OVERLAY_SELECTOR) || !isPopup(target)) return;
      event.stopPropagation();
      event.preventDefault();
    };

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('click', onBackdropClick, true);
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('click', onBackdropClick, true);
      html.classList.remove('admin-overlay-open');
      html.style.removeProperty('--admin-scrollbar-w');
    };
  }, []);

  return null;
}
