'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRateLimitCountdown } from '../../hooks/use-rate-limit-countdown';
import RateLimitNotice from '../common/RateLimitNotice';
import type { AuthSession } from '../../types/auth.types';
import type { Cart } from '../../types/cart.types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX = 254;
const NAME_MAX = 120;
/** POST /auth/email-code: "valid 10 minutes". */
const CODE_TTL_MS = 10 * 60 * 1000;
/** Same cool-down as resend-otp (60 seconds), which the existing OTP screen already applies. */
const RESEND_COOLDOWN_MS = 60 * 1000;

type Step = 'email' | 'code';

function errorCodeOf(err: unknown): string {
  const data = (err as { data?: unknown } | null)?.data;
  const code = data && typeof data === 'object' ? (data as { errorCode?: unknown }).errorCode : undefined;
  return typeof code === 'string' ? code : '';
}

function statusOf(err: unknown): number | undefined {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === 'number' ? status : undefined;
}

function isNetworkError(err: unknown) {
  return statusOf(err) === undefined && err instanceof TypeError;
}

function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** True when the merged cart has to be reviewed on the cart page before checkout. */
export function cartNeedsReview(raw: Cart | null): boolean {
  if (!raw) return false;
  const cart = ((raw as unknown as { data?: Cart }).data ?? raw) as Cart;
  if (cart.readyForCheckout === false) return true;
  return Array.isArray(cart.items) && cart.items.some((item) => Array.isArray(item.issues) && item.issues.length > 0);
}

interface GuestCheckoutFormProps {
  /** Runs after the session started and the guest cart was merged. */
  onSignedIn?: (result: { session: AuthSession; cart: Cart | null }) => void;
}

export default function GuestCheckoutForm({ onSignedIn }: GuestCheckoutFormProps) {
  const { requestEmailCode, verifyEmailCode } = useAuth();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [code, setCode] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [codeError, setCodeError] = useState('');
  const [info, setInfo] = useState('');
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  const emailKey = email.trim().toLowerCase();
  // The code endpoint and its resend share one limit; verify has its own.
  const sendLimit = useRateLimitCountdown(emailKey);
  const verifyLimit = useRateLimitCountdown(emailKey);

  // One clock for the resend cool-down and the code's validity, only while a code is out.
  useEffect(() => {
    if (step !== 'code' || sentAt === null) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [step, sentAt]);

  useEffect(() => {
    if (step === 'code') codeInputRef.current?.focus();
  }, [step]);

  const resendLeft = sentAt === null ? 0 : sentAt + RESEND_COOLDOWN_MS - now;
  const validLeft = sentAt === null ? 0 : sentAt + CODE_TTL_MS - now;
  const expired = sentAt !== null && validLeft <= 0;

  const sendCode = async (isResend: boolean) => {
    if (busyRef.current || sendLimit.active) return;
    const trimmed = email.trim();
    if (!trimmed) { setEmailError('Enter your email address.'); return; }
    if (trimmed.length > EMAIL_MAX || !EMAIL_PATTERN.test(trimmed)) { setEmailError('Enter a valid email address.'); return; }
    if (fullName.trim().length > NAME_MAX) { setError(`Full name must be ${NAME_MAX} characters or fewer.`); return; }
    busyRef.current = true;
    setSending(true);
    setError('');
    setEmailError('');
    setInfo('');
    sendLimit.reset();
    try {
      await requestEmailCode({ email: trimmed, fullName: fullName.trim() || undefined, marketingOptIn });
      const at = Date.now();
      setSentAt(at);
      setNow(at);
      setCode('');
      setCodeError('');
      setStep('code');
      // Worded so it never says whether the email already has an account.
      setInfo(isResend
        ? 'If the address can receive email, a new verification code has been sent.'
        : 'If the address can receive email, a verification code has been sent.');
    } catch (err: unknown) {
      if (sendLimit.handleError(err)) return;
      if (statusOf(err) === 400) setEmailError('Enter a valid email address.');
      else if (isNetworkError(err)) setError('We could not reach the store. Check your connection and try again.');
      else setError('We could not send a code right now. Please try again.');
    } finally {
      busyRef.current = false;
      setSending(false);
    }
  };

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busyRef.current || verifyLimit.active) return;
    if (!/^\d{6}$/.test(code)) { setCodeError('Enter the 6-digit code from the email.'); return; }
    busyRef.current = true;
    setVerifying(true);
    setError('');
    setCodeError('');
    verifyLimit.reset();
    try {
      const result = await verifyEmailCode(email.trim(), code);
      onSignedIn?.(result);
    } catch (err: unknown) {
      if (verifyLimit.handleError(err)) return;
      const errorCode = errorCodeOf(err);
      const status = statusOf(err);
      if (errorCode === 'INVALID_OTP') {
        // The backend's detail says how many tries remain, e.g. "4 attempt(s) left."
        const detail = (err as { data?: { detail?: unknown } } | null)?.data?.detail;
        const left = typeof detail === 'string' ? /(\d+)\s+attempt/i.exec(detail)?.[1] : undefined;
        setCodeError(`Invalid verification code. Please check the code and try again.${left ? ` ${left} attempt${left === '1' ? '' : 's'} left.` : ''}`);
      }
      else if (errorCode === 'OTP_EXPIRED') setCodeError('This code has expired. Request a new code.');
      else if (errorCode === 'OTP_ATTEMPTS_EXCEEDED') setCodeError('Too many incorrect attempts, so this code no longer works. Request a new code.');
      else if (errorCode === 'ACCOUNT_BLOCKED' || status === 403) setError('This account is blocked. Please contact support.');
      else if (status === 400 || status === 422) setCodeError('Invalid verification code. Please check the code and try again.');
      else if (isNetworkError(err)) setError('We could not reach the store. Check your connection and try again.');
      else setError(err instanceof Error && err.message ? err.message : 'We could not sign you in. Please try again.');
    } finally {
      busyRef.current = false;
      setVerifying(false);
    }
  };

  if (step === 'email') {
    return (
      <form className="auth-form guest-checkout-form" onSubmit={(event) => { event.preventDefault(); void sendCode(false); }} noValidate>
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={EMAIL_MAX}
            value={email}
            onChange={(event) => { setEmail(event.target.value); setEmailError(''); }}
            aria-invalid={Boolean(emailError)}
            required
          />
          {emailError && <span className="field-error">{emailError}</span>}
        </label>
        <label>
          <span>Full name <span className="field-hint">(optional)</span></span>
          <input
            autoComplete="name"
            maxLength={NAME_MAX}
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
        </label>
        <label className="guest-checkout-check">
          <input type="checkbox" checked={marketingOptIn} onChange={(event) => setMarketingOptIn(event.target.checked)} />
          <span>Email me offers and updates</span>
        </label>
        <RateLimitNotice limit={sendLimit} />
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button className="btn primary" type="submit" disabled={sending || sendLimit.active}>
          {sending ? <><Loader2 className="spin" size={15} /> Sending code…</> : <><Mail size={15} /> Continue</>}
        </button>
        <p className="guest-checkout-note">We’ll email you a 6-digit code to confirm it’s you. No password needed.</p>
      </form>
    );
  }

  return (
    <form className="auth-form guest-checkout-form" onSubmit={verify} noValidate>
      {info && <div className="auth-success" role="status">{info}</div>}
      <p className="guest-checkout-email">
        Code sent to <b>{email.trim()}</b>
        <button
          type="button"
          className="auth-link"
          onClick={() => { setStep('email'); setInfo(''); setError(''); setCodeError(''); }}
          disabled={verifying}
        >
          <ArrowLeft size={13} /> Use a different email
        </button>
      </p>
      <label>
        Verification code
        <input
          ref={codeInputRef}
          className="otp-input"
          value={code}
          onChange={(event) => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setCodeError(''); }}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          aria-invalid={Boolean(codeError)}
          required
        />
        {codeError && <span className="field-error" role="alert">{codeError}</span>}
      </label>
      <p className={`guest-checkout-timer${expired ? ' is-expired' : ''}`}>
        {expired ? 'This code has expired. Request a new code.' : `Code expires in ${formatClock(validLeft)}`}
      </p>
      <RateLimitNotice limit={verifyLimit} />
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="btn primary" type="submit" disabled={verifying || verifyLimit.active}>
        {verifying ? <><Loader2 className="spin" size={15} /> Verifying…</> : <><ShieldCheck size={15} /> Verify and continue</>}
      </button>
      <button
        type="button"
        className="auth-link guest-checkout-resend"
        onClick={() => void sendCode(true)}
        disabled={sending || verifying || resendLeft > 0 || sendLimit.active}
      >
        {sending ? 'Sending…'
          : sendLimit.active ? `Resend in ${sendLimit.secondsLeft}s`
            : resendLeft > 0 ? `Resend code in ${Math.ceil(resendLeft / 1000)}s`
              : 'Resend code'}
      </button>
      <RateLimitNotice limit={sendLimit} />
    </form>
  );
}
