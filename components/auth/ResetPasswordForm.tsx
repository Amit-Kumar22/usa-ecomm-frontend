'use client';

import React, { useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { ApiError } from '../../lib/api';
import { tokenStorage } from '../../lib/tokenStorage';
import { validatePassword } from './RegisterForm';
import styles from './AuthShell.module.css';

export type PasswordLinkKind = 'reset' | 'invite';

/** Whoever was signed in on this browser must not be carried past the login page. */
function forgetSessions() {
  tokenStorage.clear('customer');
  tokenStorage.clear('admin');
}

export default function ResetPasswordForm({ token, kind = 'reset' }: { token: string; kind?: PasswordLinkKind }) {
  const { resetPassword } = useAuth();
  const invite = kind === 'invite';
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string; form?: string }>({});
  const [linkError, setLinkError] = useState(
    token ? '' : 'This link is incomplete. Please open the full link from your email.',
  );
  const [done, setDone] = useState(false);
  const submitting = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    const password = newPassword ? validatePassword(newPassword) : 'Enter a new password';
    const mismatch = !confirm ? 'Confirm your new password' : newPassword !== confirm ? 'Passwords do not match' : '';
    if (password || mismatch) {
      setErrors({ password: password || undefined, confirm: mismatch || undefined });
      return;
    }

    setErrors({});
    submitting.current = true;
    setLoading(true);
    try {
      await resetPassword(token, newPassword);
      setDone(true);
    } catch (cause) {
      const err = cause as ApiError;
      const message = err?.message || 'We could not set your password. Please try again.';
      // A used or expired link cannot succeed on a retry, so offer the way forward instead.
      if ((err?.data as { errorCode?: string } | undefined)?.errorCode === 'INVALID_RESET_TOKEN') setLinkError(message);
      else setErrors({ form: message });
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="auth-form" role="status">
        <p className={styles.success}>
          <CheckCircle2 size={20} aria-hidden="true" />
          {invite ? 'Your password has been set successfully!' : 'Your password has been reset successfully!'}
        </p>
        {/* A full page load, so nothing from an earlier session stays in memory. */}
        <a className="btn primary" href="/login" onClick={forgetSessions}>Go to Login</a>
      </div>
    );
  }

  if (linkError) {
    return (
      <div className="auth-form">
        <p className={styles.problem} role="alert">{linkError}</p>
        {invite && <p className={styles.hint}>Ask your administrator to send a new invitation. Already set a password? Sign in, or reset it if you forgot it.</p>}
        {invite && <a className="btn primary" href="/login">Go to Login</a>}
        <a className={invite ? 'auth-link' : 'btn primary'} href="/forgot-password">
          {invite ? 'Forgot password?' : 'Request a new link'}
        </a>
      </div>
    );
  }

  const field = (
    id: 'password' | 'confirm', label: string, value: string, onChange: (next: string) => void, hint?: string,
  ) => (
    <div className={styles.field}>
      <label htmlFor={`new-${id}`}>{label}</label>
      <div className="pw-wrap">
        <input
          id={`new-${id}`}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={(e) => { onChange(e.target.value); setErrors((current) => ({ ...current, [id]: undefined, form: undefined })); }}
          autoComplete="new-password"
          disabled={loading}
          aria-invalid={Boolean(errors[id])}
          aria-describedby={errors[id] || hint ? `new-${id}-note` : undefined}
        />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide passwords' : 'Show passwords'}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {errors[id]
        ? <small id={`new-${id}-note`} className={styles.fieldError} role="alert">{errors[id]}</small>
        : hint && <small id={`new-${id}-note`} className="field-hint">{hint}</small>}
    </div>
  );

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      {field('password', 'New Password', newPassword, setNewPassword, '10-64 characters with uppercase, lowercase, number & symbol.')}
      {field('confirm', 'Confirm New Password', confirm, setConfirm)}
      {errors.form && <div className="auth-error" role="alert">{errors.form}</div>}
      <button className="btn primary" type="submit" disabled={loading}>
        {invite ? (loading ? 'Setting password...' : 'Set Password') : (loading ? 'Resetting...' : 'Reset Password')}
      </button>
    </form>
  );
}
