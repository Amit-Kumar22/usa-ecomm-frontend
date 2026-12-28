'use client';

import React, { useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { adminSubscriptionService } from '../../../services/admin/admin-subscription.service';
import { adminSubscriptionError } from '../../../lib/admin-subscriptions';
import SubscriptionConfirm from './SubscriptionConfirm';

interface Props {
  token: string | null;
  /** False when the settings say subscriptions are off. */
  enabled: boolean;
  onClose: () => void;
  /** The run was sent, so the subscribers may have changed. */
  onRan: () => void;
  onAuthError: (err: unknown) => boolean;
}

export default function SubscriptionRunDialog({ token, enabled, onClose, onRan, onAuthError }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const busyRef = useRef(false);

  const run = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const res = await adminSubscriptionService.runSubscriptionProcessing(token);
      const count = res?.boxesPrepared;
      setResult(typeof count !== 'number' ? 'The run finished. The server did not say how many boxes were prepared.'
        : count === 0 ? 'The run finished. No boxes were due, so none were prepared.'
          : `The run finished. ${count.toLocaleString('en-US')} ${count === 1 ? 'box was' : 'boxes were'} prepared.`);
      onRan();
    } catch (err) {
      if (onAuthError(err)) return;
      setError(adminSubscriptionError(err, 'run'));
      onRan();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div className="modal-backdrop adm-ret-action-backdrop">
        <div className="confirm-box adm-gc-action adm-sub-confirm" role="alertdialog" aria-modal="true" aria-labelledby="adm-sub-run-title">
          <h3 id="adm-sub-run-title"><CheckCircle2 size={18} aria-hidden="true" /> Subscription run complete</h3>
          <p className="muted adm-sub-confirm-text" role="status">{result}</p>
          <div className="btn-row"><button data-modal-close type="button" className="btn primary" onClick={onClose}>Done</button></div>
        </div>
      </div>
    );
  }

  return (
    <SubscriptionConfirm title="Run subscriptions now?" confirmLabel="Run Now" busyLabel="Running…" busy={busy} error={error} onCancel={onClose} onConfirm={() => void run()}>
      <p>Are you sure you want to run subscription processing now? Eligible subscriptions will be processed according to the backend schedule and rules.</p>
      <p>This already happens by itself every hour. Run it now only if a due box should not wait.</p>
      {!enabled && <p><b>Subscriptions are off, so no boxes should be prepared.</b></p>}
    </SubscriptionConfirm>
  );
}
