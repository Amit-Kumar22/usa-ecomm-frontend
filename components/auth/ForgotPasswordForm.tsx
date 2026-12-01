'use client';

import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';

export default function ForgotPasswordForm() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email) { setError('Email is required'); return; }
    setLoading(true);
    try {
      await forgotPassword(email.trim());
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="auth-form">
        <div className="auth-success">If an account exists for <b>{email}</b>, a password reset link has been sent.</div>
        <a className="btn primary" href="/login">Back to sign in</a>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <p className="auth-sub">Enter your email and we&apos;ll send you a reset link.</p>
      <label>Email
        <input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" required />
      </label>
      {error && <div className="auth-error">{error}</div>}
      <button className="btn primary" type="submit" disabled={loading}>{loading ? 'Sending...' : 'Send reset link'}</button>
      <a className="auth-link" href="/login">Back to sign in</a>
    </form>
  );
}