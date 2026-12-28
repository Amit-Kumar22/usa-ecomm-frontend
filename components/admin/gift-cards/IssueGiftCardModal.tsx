'use client';

import React, { useRef, useState } from 'react';
import { Gift, Loader2, TriangleAlert, X } from 'lucide-react';
import { adminGiftCardService } from '../../../services/admin/admin-gift-card.service';
import { EMPTY_ISSUE_FORM, GIFT_CARD_LIMITS, adminGiftCardError, buildIssueRequest, issueRange, type IssueErrors, type IssueForm } from '../../../lib/admin-gift-cards';
import { formatCurrencyAmount } from '../../../lib/currency';
import type { AdminGiftCardSettings, IssuedGiftCard } from '../../../types/admin-gift-card.types';

interface Props {
  token: string | null;
  settings: AdminGiftCardSettings | null;
  onClose: () => void;
  onIssued: (issued: IssuedGiftCard, emailRequested: boolean) => void;
  /** Returns true when it handled the error (signed out). */
  onAuthError: (err: unknown) => boolean;
  /** The request failed without a clear answer: the list may have a new card. */
  onUncertain: () => void;
}

export default function IssueGiftCardModal({ token, settings, onClose, onIssued, onAuthError, onUncertain }: Props) {
  const [form, setForm] = useState<IssueForm>(EMPTY_ISSUE_FORM);
  const [errors, setErrors] = useState<IssueErrors>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const range = issueRange(settings);

  const set = <K extends keyof IssueForm>(key: K, value: IssueForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
    setError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;
    const { errors: found, payload } = buildIssueRequest(form, range);
    setErrors(found);
    if (!payload) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      const issued = await adminGiftCardService.createGiftCard(payload, token);
      onIssued(issued, payload.sendEmail);
    } catch (err) {
      if (onAuthError(err)) return;
      setError(adminGiftCardError(err, 'issue'));
      const status = (err as { status?: number } | null)?.status;
      if (status === undefined || status >= 500) onUncertain();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const text = (key: 'recipientName' | 'recipientEmail' | 'senderName', label: string, max: number, type = 'text') => (
    <label className="field">
      {label}
      <input type={type} value={form[key]} maxLength={max} onChange={(e) => set(key, e.target.value)} disabled={saving} aria-invalid={Boolean(errors[key])} autoComplete="off" />
      {errors[key] && <span className="field-error">{errors[key]}</span>}
    </label>
  );

  const validity = settings?.validityDays;
  return (
    <div className="modal-backdrop combo-modal-backdrop">
      <div className="modal combo-form-modal adm-gc-modal" role="dialog" aria-modal="true" aria-labelledby="adm-gc-issue-title">
        <div className="combo-modal-head adm-gc-head">
          <h3 id="adm-gc-issue-title"><Gift size={17} aria-hidden="true" /> Issue gift card</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} disabled={saving} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          <form id="adm-gc-issue-form" onSubmit={submit} noValidate>
            {error && <div className="auth-error combo-form-alert" role="alert">{error}</div>}
            {settings && settings.redeemEnabled !== true && <p className="adm-gc-status is-problem"><TriangleAlert size={15} aria-hidden="true" /> <span>The recipient cannot redeem this card until store credit is switched on in Rewards settings.</span></p>}
            <div className="combo-grid">
              <label className="field">
                Amount (USD) *
                <span className="combo-affix">
                  <span>$</span>
                  <input inputMode="decimal" value={form.amount} onChange={(e) => set('amount', e.target.value.replace(/[^\d.]/g, '').slice(0, 9))} disabled={saving} aria-invalid={Boolean(errors.amount)} placeholder="50" />
                </span>
                {errors.amount
                  ? <span className="field-error">{errors.amount}</span>
                  : <span className="combo-hint">{formatCurrencyAmount(range.min, 'USD')} to {formatCurrencyAmount(range.max, 'USD')}</span>}
              </label>
              <label className="field">
                Expiry date
                <input type="date" value={form.expiresOn} onChange={(e) => set('expiresOn', e.target.value)} disabled={saving} aria-invalid={Boolean(errors.expiresOn)} />
                {errors.expiresOn
                  ? <span className="field-error">{errors.expiresOn}</span>
                  : <span className="combo-hint">{!settings ? 'Empty: the validity in the settings' : validity ? `Empty: ${validity} days from today` : 'Empty: never expires'}</span>}
              </label>
              {text('recipientName', 'Recipient name', GIFT_CARD_LIMITS.nameMax)}
              {text('recipientEmail', `Recipient email${form.sendEmail ? ' *' : ''}`, GIFT_CARD_LIMITS.emailMax, 'email')}
              {text('senderName', 'Sender name', GIFT_CARD_LIMITS.nameMax)}
              <label className="field">
                Internal note
                <input value={form.note} maxLength={GIFT_CARD_LIMITS.noteMax} onChange={(e) => set('note', e.target.value)} disabled={saving} placeholder="Only staff see this" autoComplete="off" />
              </label>
              <label className="field span-2">
                Message to the recipient
                <textarea rows={2} value={form.message} maxLength={GIFT_CARD_LIMITS.messageMax} onChange={(e) => set('message', e.target.value)} disabled={saving} />
                <span className="combo-hint">{form.message.length}/{GIFT_CARD_LIMITS.messageMax}</span>
              </label>
              <label className="combo-check adm-gc-toggle span-2">
                <input type="checkbox" role="switch" checked={form.sendEmail} onChange={(e) => set('sendEmail', e.target.checked)} disabled={saving} />
                <span>Email the code to the recipient{!form.sendEmail && <small>Off: you need to send the code yourself.</small>}</span>
              </label>
            </div>
          </form>
        </div>
        <div className="combo-modal-foot">
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" form="adm-gc-issue-form" className="btn primary" disabled={saving}>
            {saving ? <><Loader2 size={14} className="spin" /> Issuing…</> : 'Issue gift card'}
          </button>
        </div>
      </div>
    </div>
  );
}
