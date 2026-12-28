'use client';

import React, { useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { adminSegmentService } from '../../../services/admin/admin-segment.service';
import { downloadBlob } from '../../../lib/product-csv';
import { CSV_PRIVACY_NOTE, adminSegmentError, segmentCsvFilename } from '../../../lib/admin-segments';
import type { Segment } from '../../../types/admin-segment.types';

export interface SegmentActionProps {
  token: string | null;
  onToast: (type: 'success' | 'error', message: string) => void;
  /** Returns true when it handled the error (signed out). */
  onAuthError: (err: unknown) => boolean;
}

/** The export button, always with the privacy note beside it. */
export default function SegmentExport({ segment, token, onToast, onAuthError, onDone }: SegmentActionProps & { segment: Segment; onDone?: () => void }) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const run = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const blob = await adminSegmentService.exportSegmentCSV(segment.segmentId, token);
      const filename = segmentCsvFilename(segment.name);
      downloadBlob(blob, filename);
      onToast('success', `${filename} was downloaded.`);
      onDone?.();
    } catch (err) {
      if (!onAuthError(err)) onToast('error', adminSegmentError(err, 'export'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="adm-sg-export">
      <button type="button" className="btn ghost small" onClick={() => void run()} disabled={busy}>
        {busy ? <><Loader2 size={13} className="spin" /> Exporting…</> : <><Download size={13} /> Export CSV</>}
      </button>
      <small>{CSV_PRIVACY_NOTE}</small>
    </div>
  );
}
