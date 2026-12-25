'use client';

import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRateLimitCountdown } from '../../hooks/use-rate-limit-countdown';
import RateLimitNotice from '../common/RateLimitNotice';

export default function OTPVerification() {
  const { verifyEmail, resendOtp } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const email = params?.get('email') || '';
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [requests, setRequests] = useState(0);
  // 429s on verify and on resend each wait out their own Retry-After.
  const verifyLimit = useRateLimitCountdown(email);
  const resendLimit = useRateLimitCountdown(email);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown(c => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (verifyLimit.active) return;
    if (!/^\d{6}$/.test(code)) { setError('Enter the 6-digit code'); return; }
    verifyLimit.reset();
    setLoading(true);
    try {
      await verifyEmail(email, code);
      setSuccess('Email verified successfully');
    } catch (err: any) {
      // 429: the countdown explains it; the code the user typed is kept.
      if (verifyLimit.handleError(err)) return;
      setError(err?.message || 'Invalid or expired OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || requests >= 5 || resendLimit.active) return;
    setError(''); setSuccess('');
    resendLimit.reset();
    try {
      await resendOtp(email);
      setRequests(r => r + 1);
      setCooldown(60);
      setSuccess('A new code has been sent');
    } catch (err: any) {
      if (resendLimit.handleError(err)) return;
      setError(err?.message || 'Failed to resend OTP');
    }
  };

  return (
    <form className="auth-form" onSubmit={handleVerify}>
      <p className="auth-sub">Enter the 6-digit code sent to <b>{email}</b></p>
      <label>Verification code
        <input className="otp-input" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" maxLength={6} required />
      </label>
      {error && <div className="auth-error">{error}</div>}
      {success && <div className="auth-success">{success}</div>}
      <RateLimitNotice limit={verifyLimit} />
      <button className="btn primary" type="submit" disabled={loading || verifyLimit.active}>{loading ? 'Verifying...' : 'Verify Email'}</button>
      <button type="button" className="auth-link" onClick={handleResend} disabled={cooldown > 0 || requests >= 5 || resendLimit.active}>
        {requests >= 5 ? 'Too many requests' : cooldown > 0 ? `Resend in ${cooldown}s` : resendLimit.active ? `Resend in ${resendLimit.secondsLeft}s` : 'Resend OTP'}
      </button>
      <RateLimitNotice limit={resendLimit} />
    </form>
  );
}