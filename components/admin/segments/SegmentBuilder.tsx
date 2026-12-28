'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Loader2, Users, X } from 'lucide-react';
import { adminSegmentService } from '../../../services/admin/admin-segment.service';
import {
  EMPTY_SEGMENT_FORM,
  SEGMENT_LIMITS,
  SEGMENT_PRESETS,
  adminSegmentError,
  buildSegmentPayload,
  countText,
  readRules,
  segmentFieldErrors,
  segmentToForm,
  withoutEmptyRules,
  type SegmentForm,
  type SegmentFormErrors,
} from '../../../lib/admin-segments';
import type { Segment, SegmentPreviewResponse } from '../../../types/admin-segment.types';
import StateSelector from '../shipping/StateSelector';
import SegmentCustomersTable from './SegmentCustomersTable';
import type { SegmentActionProps } from './SegmentExport';
import { useSegment } from './useSegment';

const PREVIEW_DELAY_MS = 600;

interface Props extends Omit<SegmentActionProps, 'onToast'> {
  /** null creates a new segment. */
  segmentId: string | null;
  onClose: () => void;
  onSaved: (segment: Segment, mode: 'create' | 'edit') => void;
  /** The list may differ from what is shown. */
  onStale: () => void;
}

export default function SegmentBuilder({ segmentId, token, onAuthError, onClose, onSaved, onStale }: Props) {
  const mode = segmentId ? 'edit' : 'create';
  const { segment, error: loadError, retry } = useSegment(segmentId, token, onAuthError);
  const [form, setForm] = useState<SegmentForm | null>(segmentId ? null : EMPTY_SEGMENT_FORM);
  const [errors, setErrors] = useState<SegmentFormErrors>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => { if (segment) setForm((prev) => prev ?? segmentToForm(segment)); }, [segment]);

  /* ----- live preview: only when the rules themselves change ----- */
  const read = useMemo(() => (form ? readRules(form) : null), [form]);
  const rulesKey = read?.rules ? JSON.stringify(withoutEmptyRules(read.rules)) : null;
  const [preview, setPreview] = useState<{ key: string; data: SegmentPreviewResponse } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [previewAttempt, setPreviewAttempt] = useState(0);

  useEffect(() => {
    setPreviewError('');
    if (rulesKey === null || !token) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      // The API requires a name even here; it is not saved.
      adminSegmentService.previewSegment({ name: 'Preview', ...JSON.parse(rulesKey) }, token, controller.signal)
        .then((data) => { if (!controller.signal.aborted) setPreview({ key: rulesKey, data }); })
        .catch((err) => { if (!controller.signal.aborted && !onAuthError(err)) setPreviewError(adminSegmentError(err, 'preview')); });
    }, PREVIEW_DELAY_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [rulesKey, token, previewAttempt, onAuthError]);

  const updating = rulesKey !== null && preview?.key !== rulesKey && !previewError;

  const set = <K extends keyof SegmentForm>(key: K, value: SegmentForm[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setSaveError('');
  };

  const applyPreset = (preset: (typeof SEGMENT_PRESETS)[number]) => {
    setForm((prev) => ({ ...EMPTY_SEGMENT_FORM, description: prev?.description ?? '', name: preset.name, ...preset.values }));
    setErrors({});
    setSaveError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form || savingRef.current) return;
    const { errors: found, payload } = buildSegmentPayload(form, mode);
    setErrors(found);
    if (!payload) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      onSaved(segmentId
        ? await adminSegmentService.updateSegment(segmentId, payload, token)
        : await adminSegmentService.createSegment(payload, token), mode);
    } catch (err) {
      if (onAuthError(err)) return;
      const status = (err as { status?: number } | null)?.status;
      const message = adminSegmentError(err, mode === 'edit' ? 'update' : 'create');
      setErrors(status === 409 ? { name: message } : segmentFieldErrors(err));
      setSaveError(message);
      if (status === undefined || status === 404 || status >= 500) onStale();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // Rule problems show while typing, so the reason the preview stopped is visible.
  const errorFor = (key: keyof SegmentForm) => errors[key] || read?.errors[key];

  const number = (key: 'minOrders' | 'maxOrders' | 'minSpend' | 'maxSpend' | 'orderedWithinDays' | 'notOrderedForDays' | 'joinedWithinDays', label: string, unit: '' | '$' | 'days' = '') => {
    const input = (
      <input
        inputMode={unit === '$' ? 'decimal' : 'numeric'}
        value={form?.[key] ?? ''}
        placeholder="Any"
        onChange={(e) => set(key, (unit === '$' ? e.target.value.replace(/[^\d.]/g, '') : e.target.value.replace(/\D/g, '')).slice(0, 10))}
        disabled={saving}
        aria-invalid={Boolean(errorFor(key))}
      />
    );
    return (
      <label className="field">
        {label}
        {unit ? <span className="combo-affix">{unit === '$' && <span>$</span>}{input}{unit === 'days' && <span>days</span>}</span> : input}
        {errorFor(key) && <span className="field-error">{errorFor(key)}</span>}
      </label>
    );
  };

  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-sg-modal adm-sg-builder" role="dialog" aria-modal="true" aria-labelledby="adm-sg-form-title">
        <div className="combo-modal-head">
          <h3 id="adm-sg-form-title">{mode === 'edit' ? `Edit${segment ? `: ${segment.name}` : ' segment'}` : 'Create segment'}</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} disabled={saving} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          {!form ? (
            loadError ? (
              <div className="combo-modal-state">
                <div className="auth-error" role="alert">{loadError}</div>
                <button type="button" className="btn ghost small" onClick={retry}>Retry</button>
              </div>
            ) : <div className="muted combo-modal-state"><Loader2 size={16} className="spin" /> Loading segment…</div>
          ) : (
            <div className="adm-sg-columns">
              <form id="adm-sg-form" className="adm-sg-form" onSubmit={submit} noValidate>
                {saveError && <div className="auth-error" role="alert">{saveError}</div>}
                {mode === 'create' && (
                  <div className="adm-sg-presets" role="group" aria-label="Start from a preset">
                    {SEGMENT_PRESETS.map((p) => (
                      <button key={p.name} type="button" onClick={() => applyPreset(p)} disabled={saving}><b>{p.name}</b><small>{p.hint}</small></button>
                    ))}
                  </div>
                )}
                <div className="combo-grid">
                  <label className="field span-2">
                    Segment name *
                    <input value={form.name} maxLength={SEGMENT_LIMITS.nameMax} onChange={(e) => set('name', e.target.value)} disabled={saving} aria-invalid={Boolean(errors.name)} autoComplete="off" />
                    {errors.name && <span className="field-error">{errors.name}</span>}
                  </label>
                  <label className="field span-2">
                    Description
                    <input value={form.description} maxLength={SEGMENT_LIMITS.descriptionMax} onChange={(e) => set('description', e.target.value)} disabled={saving} aria-invalid={Boolean(errors.description)} autoComplete="off" />
                    {errors.description && <span className="field-error">{errors.description}</span>}
                  </label>
                </div>
                <p className="adm-sg-rules-title"><b>Rules</b> Customers must match all of them. Only paid orders count.</p>
                <div className="combo-grid">
                  {number('minOrders', 'Minimum orders')}
                  {number('maxOrders', 'Maximum orders')}
                  {number('minSpend', 'Minimum spend', '$')}
                  {number('maxSpend', 'Maximum spend', '$')}
                  {number('orderedWithinDays', 'Ordered within', 'days')}
                  {number('notOrderedForDays', 'Not ordered for', 'days')}
                  {number('joinedWithinDays', 'Joined within', 'days')}
                  <label className="combo-check adm-gc-toggle adm-sg-optin">
                    <input type="checkbox" role="switch" checked={form.marketingOptIn} onChange={(e) => set('marketingOptIn', e.target.checked)} disabled={saving} />
                    <span>Agreed to marketing email</span>
                  </label>
                  <div className="field span-2">
                    <span>Shipped to any of these states</span>
                    <StateSelector value={form.states} onChange={(states) => set('states', states)} disabled={saving} error={errors.states} />
                  </div>
                </div>
              </form>

              <section className="adm-sg-preview" aria-label="Live preview">
                <div className="adm-sg-count" role="status">
                  <Users size={18} aria-hidden="true" />
                  {rulesKey === null ? <span>Fix the highlighted rules to see who matches.</span>
                    : preview && !previewError ? <span className={updating ? 'is-stale' : undefined}><b>{countText(preview.data.customerCount)}</b> {preview.data.customerCount === 1 ? 'Customer Matches' : 'Customers Match'}</span>
                      : previewError ? <span>No preview</span> : <span>Counting customers…</span>}
                  {updating && <Loader2 size={15} className="spin" aria-label="Updating" />}
                </div>
                {previewError && (
                  <div className="auth-error combo-page-error" role="alert">
                    <span><AlertCircle size={14} /> {previewError}</span>
                    <button type="button" className="btn ghost small" onClick={() => setPreviewAttempt((n) => n + 1)}>Retry</button>
                  </div>
                )}
                {rulesKey !== null && !previewError && (
                  <>
                    <SegmentCustomersTable compact rows={preview?.data.sample ?? []} loading={updating} emptyText="No customers match these rules." />
                    {preview && preview.data.customerCount > preview.data.sample.length && <p className="combo-hint">Showing {preview.data.sample.length} of {countText(preview.data.customerCount)}.</p>}
                  </>
                )}
              </section>
            </div>
          )}
        </div>
        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="adm-sg-form" className="btn primary" disabled={saving || !form}>
            {saving ? <><Loader2 size={14} className="spin" /> Saving…</> : mode === 'edit' ? 'Save changes' : 'Create segment'}
          </button>
        </div>
      </div>
    </div>
  );
}
