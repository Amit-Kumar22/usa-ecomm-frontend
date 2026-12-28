'use client';

import React, { useRef, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import styles from './AuthShell.module.css';

export default function ForgotPasswordForm() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    setError('');
    if (!email.trim()) { setError('Email is required'); return; }
    submitting.current = true;
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong');
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="auth-form" role="status">
        <p className={styles.success}>
          <MailCheck size={20} aria-hidden="true" />
          <span className={styles.wrapText}>If an account exists for <b>{email.trim()}</b>, a password reset link has been sent.</span>
        </p>
        <p className={styles.hint}>Can’t see it? Check your spam folder.</p>
        <a className="btn primary" href="/login">Back to sign in</a>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <p className={styles.hint}>Enter your email and we&apos;ll send you a reset link.</p>
      <label>Email
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" disabled={loading} required />
      </label>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="btn primary" type="submit" disabled={loading}>{loading ? 'Sending...' : 'Send reset link'}</button>
      <a className={`auth-link ${styles.centerLink}`} href="/login">Back to sign in</a>
    </form>
  );
}
