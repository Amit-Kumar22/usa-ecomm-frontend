'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAdminBackOverride } from '../AdminBackButton';

/** Asks before unsaved changes are lost: closing the tab, following a link, or the header back button. */
export function useUnsavedGuard(dirty: boolean, backHref: string) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    // Capture phase: runs before Next's <Link> handler.
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(`${url.pathname}${url.search}${url.hash}`);
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);

  const leave = () => (dirty ? setPendingHref(backHref) : router.push(backHref));
  useAdminBackOverride(leave);

  const dialog = pendingHref && (
    <div className="modal-backdrop">
      <div className="confirm-box" role="alertdialog" aria-modal="true" aria-labelledby="blog-discard-title">
        <h3 id="blog-discard-title">Discard unsaved changes?</h3>
        <p className="muted">Your edits to this post have not been saved.</p>
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost" onClick={() => setPendingHref(null)}>Keep editing</button>
          <button type="button" className="btn" style={{ background: '#b42318', color: '#fff' }} onClick={() => router.push(pendingHref)}>Discard &amp; leave</button>
        </div>
      </div>
    </div>
  );
  return { leave, dialog };
}
