'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Plus, TriangleAlert, X } from 'lucide-react';
import { adminSegmentService } from '../../../services/admin/admin-segment.service';
import { adminCouponService } from '../../../services/admin/admin-coupon.service';
import { SEGMENT_LIMITS, adminSegmentError } from '../../../lib/admin-segments';
import type { Segment } from '../../../types/admin-segment.types';
import type { SegmentActionProps } from './SegmentExport';
import { useSegment } from './useSegment';

interface Props extends SegmentActionProps {
  segmentId: string;
  onClose: () => void;
  onSaved: (segment: Segment) => void;
}

const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

export default function SegmentCouponsModal({ segmentId, token, onAuthError, onClose, onSaved }: Props) {
  // Saving replaces the whole list, so it starts from the segment as it is now.
  const { segment, error: loadError, retry } = useSegment(segmentId, token, onAuthError);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  useEffect(() => { if (segment) setCodes((prev) => prev ?? segment.couponCodes ?? []); }, [segment]);

  // Suggestions only: a failure changes nothing, any existing code can still be typed.
  useEffect(() => {
    let active = true;
    adminCouponService.list({ size: 100 }, token)
      .then((res) => { if (active) setSuggestions((res?.content ?? []).map((c) => c.code)); })
      .catch(() => { /* typing still works */ });
    return () => { active = false; };
  }, [token]);

  const saved = segment?.couponCodes ?? [];
  const removed = codes ? saved.filter((code) => !codes.some((c) => same(c, code))) : [];
  const changed = codes !== null && (removed.length > 0 || codes.length !== saved.length);

  /** The list with the typed code, or null when it cannot be added. */
  const withTyped = (list: string[]): string[] | null => {
    const code = input.trim().toUpperCase();
    if (!code) return list;
    const problem = /\s/.test(code) ? 'A code cannot contain spaces. Add codes one at a time.'
      : list.some((c) => same(c, code)) ? 'This code is already in the list.'
        : list.length >= SEGMENT_LIMITS.couponsMax ? `Use at most ${SEGMENT_LIMITS.couponsMax} codes.` : '';
    if (problem) { setInputError(problem); return null; }
    return [...list, code];
  };

  const add = () => {
    if (!codes) return;
    if (!input.trim()) { setInputError('Enter a coupon code.'); return; }
    const next = withTyped(codes);
    if (next) { setCodes(next); setInput(''); setError(''); }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!codes || savingRef.current) return;
    const next = withTyped(codes);
    if (!next) return;
    setCodes(next);
    setInput('');
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      onSaved(await adminSegmentService.updateSegmentCoupons(segmentId, { couponCodes: next }, token));
    } catch (err) {
      if (!onAuthError(err)) setError(adminSegmentError(err, 'coupons'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-sg-modal adm-sg-narrow" role="dialog" aria-modal="true" aria-labelledby="adm-sg-coupons-title">
        <div className="combo-modal-head">
          <h3 id="adm-sg-coupons-title">Coupons{segment ? `: ${segment.name}` : ''}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} disabled={saving} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          {loadError ? (
            <div className="combo-modal-state">
              <div className="auth-error" role="alert">{loadError}</div>
              <button type="button" className="btn ghost small" onClick={retry}>Retry</button>
            </div>
          ) : !codes ? (
            <div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading coupons…</div>
          ) : (
            <form id="adm-sg-coupons-form" onSubmit={submit} noValidate>
              {error && <div className="auth-error combo-form-alert" role="alert">{error}</div>}
              <p className="combo-hint">Only customers in this segment can use these coupons. A coupon linked to several segments works for all of them.</p>
              <div className="adm-gc-presets">
                {codes.length === 0 && <span className="muted">No coupons yet.</span>}
                {codes.map((code) => (
                  <span key={code} className="adm-gc-chip">{code}
                    <button type="button" onClick={() => { setCodes(codes.filter((c) => c !== code)); setError(''); }} disabled={saving} aria-label={`Remove ${code}`}><X size={12} /></button>
                  </span>
                ))}
              </div>
              <div className="field adm-sg-code-field">
                <label htmlFor="adm-sg-code">Add a coupon code</label>
                <span className="adm-sg-code-row">
                  <input
                    id="adm-sg-code"
                    list="adm-sg-code-list"
                    value={input}
                    maxLength={SEGMENT_LIMITS.couponCodeMax}
                    onChange={(e) => { setInput(e.target.value.toUpperCase()); setInputError(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
                    disabled={saving}
                    aria-invalid={Boolean(inputError)}
                    autoComplete="off"
                    placeholder="LOYAL10"
                  />
                  <button type="button" className="btn ghost" onClick={add} disabled={saving}><Plus size={14} /> Add</button>
                </span>
                <datalist id="adm-sg-code-list">{suggestions.filter((s) => !codes.some((c) => same(c, s))).map((s) => <option key={s} value={s} />)}</datalist>
                {inputError && <span className="field-error" role="alert">{inputError}</span>}
              </div>
              {removed.length > 0 && (
                <p className="adm-sg-warn"><TriangleAlert size={14} aria-hidden="true" /> <span>{removed.join(', ')} will work for every customer after saving, unless linked to another segment.</span></p>
              )}
            </form>
          )}
        </div>
        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="adm-sg-coupons-form" className="btn primary" disabled={saving || !codes || (!changed && !input.trim())}>
            {saving ? <><Loader2 size={14} className="spin" /> Saving…</> : 'Save coupons'}
          </button>
        </div>
      </div>
    </div>
  );
}
