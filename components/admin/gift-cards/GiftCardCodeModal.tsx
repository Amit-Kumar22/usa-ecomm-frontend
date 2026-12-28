'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Mail, TriangleAlert } from 'lucide-react';
import { copyText } from '../../../lib/rewards';
import { formatCharge } from '../../../lib/currency';
import type { IssuedGiftCard } from '../../../types/admin-gift-card.types';

interface Props {
  issued: IssuedGiftCard;
  emailRequested: boolean;
  /** A Super Admin can open it again from the details until the page is left. */
  viewableLater: boolean;
  onClose: () => void;
}

/**
 * The only time the full code is shown. It lives in component state alone, and there is no
 * [data-modal-close] control, so Escape cannot dismiss it by accident.
 */
export default function GiftCardCodeModal({ issued, emailRequested, viewableLater, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const codeRef = useRef<HTMLElement>(null);
  const { card, code } = issued;

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const copy = async () => {
    const ok = await copyText(code);
    setCopied(ok);
    setCopyFailed(!ok);
    setConfirmClose(false);
    if (!ok && codeRef.current) window.getSelection()?.selectAllChildren(codeRef.current);
  };

  const close = () => {
    if (copied || confirmClose) onClose();
    else setConfirmClose(true);
  };

  return (
    <div className="modal-backdrop adm-ret-action-backdrop">
      <div className="confirm-box adm-gc-code-box" role="alertdialog" aria-modal="true" aria-labelledby="adm-gc-code-title" aria-describedby="adm-gc-code-warning">
        <h3 id="adm-gc-code-title">Gift card issued</h3>
        <p className="adm-gc-code-sub">{formatCharge(card?.amount)}{card?.recipientName ? ` for ${card.recipientName}` : ''}</p>
        <code ref={codeRef} className="adm-gc-code">{code}</code>
        <button type="button" className="btn primary adm-gc-copy" onClick={() => void copy()}>
          {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy Code</>}
        </button>
        <span className="sr-only" role="status">{copied ? 'Code copied' : ''}</span>
        {copyFailed && <p className="field-error">Your browser blocked copying. The code is selected: copy it by hand.</p>}
        <p id="adm-gc-code-warning" className="adm-gc-warning"><TriangleAlert size={15} aria-hidden="true" /> <span>This gift card code will only be shown once. Please copy and save it now.</span></p>
        <p className="adm-gc-mail">
          <Mail size={14} aria-hidden="true" />
          <span>{emailRequested
            ? `Emailing the code to ${card?.recipientEmail || 'the recipient'} was requested. Delivery is not confirmed here.`
            : 'No email was requested. Share the code with the recipient yourself.'}</span>
        </p>
        {confirmClose && <p className="field-error" role="alert">You have not copied the code. {viewableLater ? 'After you close this, it stays in the card’s details only until you leave or reload this page.' : 'It cannot be shown again after you close this.'}</p>}
        <button type="button" className={`btn ${confirmClose ? 'adm-ret-danger' : 'ghost'}`} onClick={close}>{confirmClose ? 'Close without copying' : 'Done'}</button>
      </div>
    </div>
  );
}
