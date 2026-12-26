'use client';

import React, { useRef, useState } from 'react';
import { Info, Loader2, Minus, Plus, X } from 'lucide-react';
import { adminRewardsService } from '../../../services/admin/admin-rewards.service';
import { REWARDS_LIMITS, adminRewardsError, buildAdjustment, formatPoints } from '../../../lib/admin-rewards';
import { formatCharge } from '../../../lib/currency';
import type { CustomerRewards, RewardKind } from '../../../types/admin-rewards.types';
import type { PickedCustomer } from './RewardsCustomerPicker';
import { useBodyScrollLock } from '../../../hooks/use-body-scroll-lock';

interface Props {
  customer: PickedCustomer;
  rewards: CustomerRewards | null;
  token: string | null;
  initialKind?: RewardKind;
  onClose: () => void;
  onDone: (updated: CustomerRewards | null, message: string) => void;
}

export default function RewardsAdjustModal({ customer, rewards, token, initialKind = 'POINTS', onClose, onDone }: Props) {
  useBodyScrollLock(true);
  const [kind, setKind] = useState<RewardKind>(initialKind);
  const [direction, setDirection] = useState<'add' | 'deduct'>('add');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'amount' | 'note', string>>>({});
  const [confirming, setConfirming] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);

  const describe = (signed: number) => {
    const abs = Math.abs(signed);
    const what = kind === 'POINTS' ? formatPoints(abs) : formatCharge({ amount: abs.toFixed(2), amountMinor: Math.round(abs * 100), currency: 'USD' });
    return `${signed < 0 ? 'Deduct' : 'Add'} ${what} ${signed < 0 ? 'from' : 'to'} ${customer.name}’s ${kind === 'POINTS' ? 'points' : 'store credit'}`;
  };

  const review = (event: React.FormEvent) => {
    event.preventDefault();
    const result = buildAdjustment(kind, direction, amount, note, rewards);
    setFieldErrors(result.error);
    setError('');
    if (result.amount === null) return;
    setConfirming(result.amount);
  };

  const apply = async () => {
    if (confirming === null || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const updated = await adminRewardsService.adjustCustomerRewards(customer.userId, { amount: confirming, kind, note }, token);
      onDone(updated, `${describe(confirming).replace(/^Add/, 'Added').replace(/^Deduct/, 'Deducted')}.`);
    } catch (err) {
      setConfirming(null);
      setError(adminRewardsError(err, 'The adjustment could not be applied.', 'adjust'));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const balance = kind === 'POINTS' ? formatPoints(rewards?.pointsBalance ?? 0) : (rewards?.storeCreditBalance ? formatCharge(rewards.storeCreditBalance) : '—');

  return (
    <div className="modal-backdrop adm-ret-action-backdrop" onClick={() => !busy && onClose()}>
      <div className="modal combo-form-modal adm-ret-action-modal" role="dialog" aria-modal="true" aria-labelledby="adm-rw-adjust-title" onClick={(e) => e.stopPropagation()}>
        <div className="combo-modal-head">
          <h3 id="adm-rw-adjust-title">Adjust balance</h3>
          <button data-modal-close type="button" className="icon-btn combo-modal-close" onClick={onClose} disabled={busy} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="combo-modal-body">
          {confirming === null ? (
            <form id="adm-rw-adjust-form" onSubmit={review} noValidate>
              {error && <div className="auth-error combo-form-alert" role="alert">{error}</div>}
              <div className="combo-grid">
                <label className="field">Customer<input value={customer.name} readOnly /></label>
                <label className="field">Customer ID<input value={customer.userId} readOnly className="adm-ret-mono" /></label>
              </div>
              <div className="field">
                <span>Adjust</span>
                <div className="adm-rw-segment" role="radiogroup" aria-label="Balance type">
                  <button type="button" role="radio" aria-checked={kind === 'POINTS'} className={kind === 'POINTS' ? 'is-active' : ''} onClick={() => { setKind('POINTS'); setFieldErrors({}); }}>Loyalty points</button>
                  <button type="button" role="radio" aria-checked={kind === 'STORE_CREDIT'} className={kind === 'STORE_CREDIT' ? 'is-active' : ''} onClick={() => { setKind('STORE_CREDIT'); setFieldErrors({}); }}>Store credit</button>
                </div>
                <span className="combo-hint">Current balance: <b>{balance}</b></span>
              </div>
              <div className="field">
                <span>Action</span>
                <div className="adm-rw-segment" role="radiogroup" aria-label="Add or deduct">
                  <button type="button" role="radio" aria-checked={direction === 'add'} className={direction === 'add' ? 'is-active is-add' : ''} onClick={() => setDirection('add')}><Plus size={13} /> Add balance</button>
                  <button type="button" role="radio" aria-checked={direction === 'deduct'} className={direction === 'deduct' ? 'is-active is-deduct' : ''} onClick={() => setDirection('deduct')}><Minus size={13} /> Deduct balance</button>
                </div>
              </div>
              <label className="field">
                {kind === 'POINTS' ? 'Points' : 'Amount (USD)'} *
                <span className="combo-affix">
                  {kind === 'STORE_CREDIT' && <span>$</span>}
                  <input
                    inputMode={kind === 'POINTS' ? 'numeric' : 'decimal'}
                    value={amount}
                    onChange={(e) => { setAmount((kind === 'POINTS' ? e.target.value.replace(/\D/g, '') : e.target.value.replace(/[^\d.]/g, '')).slice(0, 10)); setFieldErrors((p) => ({ ...p, amount: undefined })); }}
                    placeholder={kind === 'POINTS' ? '500' : '25.00'}
                    aria-invalid={Boolean(fieldErrors.amount)}
                  />
                  {kind === 'POINTS' && <span>pts</span>}
                </span>
                {fieldErrors.amount && <span className="field-error">{fieldErrors.amount}</span>}
              </label>
              <label className="field">
                Note to the customer *
                <textarea rows={2} value={note} maxLength={REWARDS_LIMITS.noteMax} onChange={(e) => { setNote(e.target.value); setFieldErrors((p) => ({ ...p, note: undefined })); }} placeholder="e.g. Sorry for the late delivery" aria-invalid={Boolean(fieldErrors.note)} />
                <span className="combo-hint">{note.length}/{REWARDS_LIMITS.noteMax} · shown to the customer, so keep it friendly</span>
                {fieldErrors.note && <span className="field-error">{fieldErrors.note}</span>}
              </label>
            </form>
          ) : (
            <div className="adm-rw-confirm">
              <p className={`adm-rw-confirm-line ${confirming < 0 ? 'is-deduct' : 'is-add'}`}>{describe(confirming)}?</p>
              <p className="combo-hint">Note shown to the customer: “{note.trim()}”</p>
              <p className="combo-form-info"><Info size={13} /> This changes the balance right away and appears in the customer’s history.</p>
              {error && <div className="auth-error combo-form-alert" role="alert">{error}</div>}
            </div>
          )}
        </div>
        <div className="combo-modal-foot">
          {confirming === null ? (
            <>
              <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
              <button type="submit" form="adm-rw-adjust-form" className={`btn ${direction === 'deduct' ? 'adm-ret-danger' : 'primary'}`}>Review {direction === 'deduct' ? 'deduction' : 'addition'}</button>
            </>
          ) : (
            <>
              <button type="button" className="btn ghost" onClick={() => setConfirming(null)} disabled={busy}>Back</button>
              <button type="button" className={`btn ${confirming < 0 ? 'adm-ret-danger' : 'primary'}`} onClick={() => void apply()} disabled={busy}>
                {busy ? <><Loader2 size={14} className="spin" /> Applying…</> : 'Confirm adjustment'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
