'use client';

import React, { useRef, useState } from 'react';
import { Check, Copy, Gift, LoaderCircle, UserPlus } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { canApplyReferral, copyText, normalizeReferralCode, pointsText, REFERRAL_CODE_MAX, referralErrorMessage, validateReferralCode } from '../../lib/rewards';
import { useHasSuccessfulOrder } from '../../hooks/use-has-successful-order';
import { errorStatus } from '../../lib/issues';
import type { MyRewards } from '../../types/rewards.types';

interface Props {
  rewards: MyRewards;
  /** Sends the code; resolves when the API accepted it. */
  onApply: (code: string) => Promise<void>;
  onToast: (type: 'success' | 'error', message: string) => void;
  onUnauthorized: () => void;
}

/** "Refer a friend" (own code) and "Have a friend's referral code?"; only while referrals are on. */
export default function ReferralSection({ rewards, onApply, onToast, onUnauthorized }: Props) {
  const { formatCharge } = useCurrency();
  const referral = rewards.referral ?? {};
  const code = referral.code?.trim() || '';
  // A friend's code only works before the first successful order. If the history can't be read, the API still decides.
  const canApply = canApplyReferral(rewards);
  const ordered = useHasSuccessfulOrder(canApply);
  const showForm = canApply && (ordered === 'no' || ordered === 'unknown');
  const showFriendCode = referral.referred === true || showForm;

  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [input, setInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [applying, setApplying] = useState(false);
  const applyingRef = useRef(false);

  const minOrder = referral.minOrder && (referral.minOrder.amountMinor ?? Number(referral.minOrder.amount) * 100) > 0 ? referral.minOrder : null;
  const referrerPoints = referral.referrerRewardPoints ?? 0;
  const refereePoints = referral.refereeRewardPoints ?? 0;
  const deliveredRule = minOrder
    ? `Points are added once your friend's first order of at least ${formatCharge(minOrder)} is delivered.`
    : "Points are added once your friend's first order is delivered.";

  const copy = async () => {
    if (!code) return;
    const ok = await copyText(code);
    if (ok) {
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 2000);
      onToast('success', 'Referral code copied.');
    } else {
      onToast('error', 'We couldn’t copy the code. Select it and copy it manually.');
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (applyingRef.current) return;
    const value = normalizeReferralCode(input);
    const problem = validateReferralCode(value, code);
    setInput(value);
    if (problem) { setInputError(problem); return; }
    applyingRef.current = true;
    setApplying(true);
    setInputError('');
    try {
      await onApply(value);
      setInput('');
    } catch (err) {
      if (errorStatus(err) === 401) { onUnauthorized(); return; }
      setInputError(referralErrorMessage(err));
    } finally {
      applyingRef.current = false;
      setApplying(false);
    }
  };

  return (
    <section className={`rw-section rw-referral${showFriendCode ? '' : ' is-own-only'}`} aria-labelledby="rw-referral-title">
      <div className="rw-referral-own">
        <h2 id="rw-referral-title"><Gift size={15} aria-hidden="true" /> Refer a friend</h2>
        {code ? (
          <div className="rw-code-row">
            <div className="rw-code" aria-label="Your referral code">
              <span>Your referral code</span>
              <b>{code}</b>
            </div>
            <button type="button" className="btn dark rw-copy" onClick={() => void copy()} aria-live="polite">
              {copied ? <><Check size={14} aria-hidden="true" /> Copied</> : <><Copy size={14} aria-hidden="true" /> Copy code</>}
            </button>
          </div>
        ) : (
          <p className="rw-muted">Your referral code isn’t available yet.</p>
        )}
        <ul className="rw-perks">
          {referrerPoints > 0 && <li>You get <b>{pointsText(referrerPoints)}</b>.</li>}
          {refereePoints > 0 && <li>Your friend gets <b>{pointsText(refereePoints)}</b>.</li>}
          {minOrder && <li>Minimum qualifying order: <b>{formatCharge(minOrder)}</b>.</li>}
          <li>Friends rewarded: <b>{(referral.friendsRewarded ?? 0).toLocaleString('en-US')}</b>.</li>
        </ul>
        <p className="rw-muted">{deliveredRule}</p>
      </div>

      {showFriendCode && <div className="rw-referral-apply">
        <h3><UserPlus size={15} aria-hidden="true" /> Have a friend’s referral code?</h3>
        {referral.referred === true ? (
          <p className="rw-muted">
            You joined with a friend’s code.{refereePoints > 0 ? <> Your {pointsText(refereePoints)}</> : ' Your welcome points'} will be added once your first qualifying order is delivered.
          </p>
        ) : (
          <form className="rw-apply-form" onSubmit={(e) => void submit(e)} noValidate>
            <p className="rw-muted">Use it before your first order. You and your friend both get points once that order is delivered.</p>
            <div className="rw-apply-row">
              <label className="sr-only" htmlFor="rw-referral-code">Friend’s referral code</label>
              <input
                id="rw-referral-code"
                className={`input rw-apply-input ${inputError ? 'has-error' : ''}`}
                value={input}
                onChange={(e) => { setInput(e.target.value.toUpperCase()); if (inputError) setInputError(''); }}
                placeholder="Enter code, e.g. K7M2QX9A"
                maxLength={REFERRAL_CODE_MAX + 4}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                disabled={applying}
                aria-invalid={Boolean(inputError)}
                aria-describedby={inputError ? 'rw-referral-error' : undefined}
              />
              <button type="submit" className="btn dark rw-apply-btn" disabled={applying}>
                {applying ? <><LoaderCircle size={14} className="orders-spinning" aria-hidden="true" /> Applying…</> : 'Apply code'}
              </button>
            </div>
            {inputError && <p className="rw-field-error" id="rw-referral-error" role="alert">{inputError}</p>}
          </form>
        )}
      </div>}
    </section>
  );
}
