'use client';

import React from 'react';
import { Edit3, Loader2, TicketPercent, Users, X } from 'lucide-react';
import { countText, describeRules } from '../../../lib/admin-segments';
import { formatReturnDate } from '../../../lib/returns';
import type { Segment } from '../../../types/admin-segment.types';
import SegmentExport, { type SegmentActionProps } from './SegmentExport';
import { useSegment } from './useSegment';

interface Props extends SegmentActionProps {
  segmentId: string;
  /** ADMIN / SUPER_ADMIN: may change and export. */
  canManage: boolean;
  onClose: () => void;
  onEdit: (segment: Segment) => void;
  onCustomers: (segment: Segment) => void;
  onCoupons: (segment: Segment) => void;
}

export default function SegmentDetails({ segmentId, canManage, token, onToast, onAuthError, onClose, onEdit, onCustomers, onCoupons }: Props) {
  const { segment, error, retry } = useSegment(segmentId, token, onAuthError);
  const rules = segment ? describeRules(segment) : [];
  const coupons = segment?.couponCodes ?? [];

  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-sg-modal" role="dialog" aria-modal="true" aria-labelledby="adm-sg-details-title">
        <div className="combo-modal-head">
          <h3 id="adm-sg-details-title">{segment?.name ?? 'Segment'}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          {error ? (
            <div className="combo-modal-state">
              <div className="auth-error" role="alert">{error}</div>
              <button type="button" className="btn ghost small" onClick={retry}>Retry</button>
            </div>
          ) : !segment ? (
            <div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading segment…</div>
          ) : (
            <>
              {segment.description && <p className="adm-sg-desc">{segment.description}</p>}
              <dl className="combo-details-grid adm-sg-facts">
                <div><dt>Customers now</dt><dd className="combo-strong">{countText(segment.customerCount)}</dd></div>
                <div><dt>Created</dt><dd>{formatReturnDate(segment.createdAt, true) || '—'}</dd></div>
                <div><dt>Last updated</dt><dd>{formatReturnDate(segment.updatedAt, true) || '—'}</dd></div>
              </dl>
              <h4 className="combo-details-subhead">Rules</h4>
              {rules.length === 0 ? <p className="muted adm-sg-desc">No rules: every customer is included.</p> : (
                <dl className="combo-details-grid adm-sg-facts">
                  {rules.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
                </dl>
              )}
              <h4 className="combo-details-subhead">Coupons only these customers can use</h4>
              {coupons.length === 0 ? <p className="muted adm-sg-desc">None.</p> : (
                <div className="adm-gc-presets">{coupons.map((code) => <span key={code} className="badge saffron">{code}</span>)}</div>
              )}
            </>
          )}
        </div>
        {segment && (
          <div className="combo-modal-foot adm-sg-foot">
            {canManage && <SegmentExport segment={segment} token={token} onToast={onToast} onAuthError={onAuthError} />}
            <button type="button" className="btn ghost" onClick={() => onCustomers(segment)}><Users size={14} /> Customers</button>
            {canManage && <button type="button" className="btn ghost" onClick={() => onCoupons(segment)}><TicketPercent size={14} /> Coupons</button>}
            {canManage && <button type="button" className="btn primary" onClick={() => onEdit(segment)}><Edit3 size={14} /> Edit</button>}
          </div>
        )}
      </div>
    </div>
  );
}
