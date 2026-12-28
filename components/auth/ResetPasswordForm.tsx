'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { validatePassword } from './RegisterForm';

export default function ResetPasswordForm({ token }: { token: string }) {
  const { resetPassword } = useAuth();
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const pwErr = validatePassword(newPassword);
    if (pwErr) { setError(pwErr); return; }
    if (newPassword !== confirm) { setError('Passwords do not match'); return; }
    setLoading(true);
    try {
      await resetPassword(token, newPassword);
      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Unable to reset password');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="auth-form">
        <div className="auth-success">Your password has been reset. You can now sign in with your new password.</div>
        <a className="btn primary" href="/login">Sign in</a>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="auth-form">
        <div className="auth-error" role="alert">This reset link is incomplete. Open the full link from your email, or request a new one.</div>
        <a className="btn primary" href="/forgot-password">Request a new link</a>
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label>New password
        <div className="pw-wrap">
          <input type={show ? 'text' : 'password'} value={newPassword} onChange={e => setNewPassword(e.target.value)} autoComplete="new-password" required />
          <button type="button" onClick={() => setShow(s => !s)} aria-label="Toggle password">{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </div>
      </label>
      <label>Confirm password
        <input type={show ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" required />
      </label>
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="btn primary" type="submit" disabled={loading}>{loading ? 'Resetting...' : 'Reset password'}</button>
      <a className="auth-link" href="/forgot-password">Link expired? Request a new one</a>
    </form>
  );
}