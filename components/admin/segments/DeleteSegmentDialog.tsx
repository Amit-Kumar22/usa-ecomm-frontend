'use client';

import React, { useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { adminSegmentService } from '../../../services/admin/admin-segment.service';
import { adminSegmentError } from '../../../lib/admin-segments';
import type { Segment } from '../../../types/admin-segment.types';
import type { SegmentActionProps } from './SegmentExport';

interface Props extends Omit<SegmentActionProps, 'onToast'> {
  segment: Segment;
  onClose: () => void;
  onDeleted: (segment: Segment) => void;
}

export default function DeleteSegmentDialog({ segment, token, onAuthError, onClose, onDeleted }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);
  const coupons = segment.couponCodes ?? [];

  const confirm = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      await adminSegmentService.deleteSegment(segment.segmentId, token);
      onDeleted(segment);
    } catch (err) {
      if (onAuthError(err)) return;
      // Already gone is what was asked for.
      if ((err as { status?: number } | null)?.status === 404) onDeleted(segment);
      else setError(adminSegmentError(err, 'delete'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop adm-ret-action-backdrop">
      <div className="confirm-box adm-gc-action" role="alertdialog" aria-modal="true" aria-labelledby="adm-sg-delete-title">
        <h3 id="adm-sg-delete-title">Delete “{segment.name}”?</h3>
        <p className="muted">The segment and its rules are removed. Customers and their orders are not affected. This cannot be undone.</p>
        {coupons.length > 0 && <p className="adm-sg-warn"><span><b>{coupons.join(', ')}</b> will work for every customer again, unless linked to another segment.</span></p>}
        {error && <div className="auth-error" role="alert">{error}</div>}
        <div className="btn-row">
          <button data-modal-close type="button" className="btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn adm-ret-danger" onClick={() => void confirm()} disabled={busy}>
            {busy ? <><Loader2 size={14} className="spin" /> Deleting…</> : 'Delete segment'}
          </button>
        </div>
      </div>
    </div>
  );
}
