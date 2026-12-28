'use client';

import React, { useState } from 'react';
import { Copy, Eye, EyeOff } from 'lucide-react';
import { copyText } from '../../../lib/rewards';

interface Props {
  /** The code from this visit's create response, or null: no API returns it again. */
  code: string | null;
  masked: string;
  /** The card is unused and was issued by staff, so it can be replaced. */
  replaceable: boolean;
  onToast: (type: 'success' | 'error', message: string) => void;
}

/** Super Admin only. The code is put on the page only while it is shown. */
export default function GiftCardFullCode({ code, masked, replaceable, onToast }: Props) {
  const [shown, setShown] = useState(false);

  if (!code) {
    return (
      <>
        <span className="adm-gc-last4">{masked}</span>
        <small className="adm-gc-code-note">
          The full code is available only when a card is issued, and the store cannot return it again.
          {replaceable && ' If it is lost, disable this card and issue a new one.'}
        </small>
      </>
    );
  }

  const copy = async () => {
    if (await copyText(code)) { onToast('success', 'Gift card code copied.'); return; }
    setShown(true);
    onToast('error', 'Your browser blocked copying. The code is shown: copy it by hand.');
  };

  return (
    <>
      <span className="adm-gc-code-row">
        <code>{shown ? code : masked}</code>
        <button type="button" className="btn ghost small" onClick={() => setShown((v) => !v)} aria-pressed={shown}>
          {shown ? <><EyeOff size={13} /> Hide Code</> : <><Eye size={13} /> Show Code</>}
        </button>
        <button type="button" className="btn ghost small" onClick={() => void copy()}><Copy size={13} /> Copy Code</button>
      </span>
      <small className="adm-gc-code-note">Available until you leave or reload this page.</small>
    </>
  );
}
