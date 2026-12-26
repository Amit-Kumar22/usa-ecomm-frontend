'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { validatePassword } from '../auth/RegisterForm';

function errorCodeOf(err: unknown): string {
  const data = (err as { data?: unknown } | null)?.data;
  const code = data && typeof data === 'object' ? (data as { errorCode?: unknown }).errorCode : undefined;
  return typeof code === 'string' ? code : '';
}

/** The backend's newPassword field error, when it sent one. */
function newPasswordFieldError(err: unknown): string {
  const data = (err as { data?: unknown } | null)?.data;
  const list = data && typeof data === 'object' ? (data as { fieldErrors?: unknown }).fieldErrors : undefined;
  if (!Array.isArray(list)) return '';
  const hit = list.find((item) => item && typeof item === 'object' && (item as { field?: unknown }).field === 'newPassword');
  const message = hit ? (hit as { message?: unknown }).message : undefined;
  return typeof message === 'string' && message.trim() ? message.trim() : '';
}

interface SetPasswordCardProps {
  /** Called after the password was set (e.g. to show a page toast). */
  onPasswordSet?: () => void;
}

/**
 * For password-less accounts (guest checkout by email code, or Google only): set a first
 * password without a current one. Renders nothing for accounts that already have a password.
 */
export default function SetPasswordCard({ onPasswordSet }: SetPasswordCardProps) {
  const { accessToken, profile, profileLoading, fetchProfile, setPassword } = useAuth();
  const [password, setPasswordValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const requestedRef = useRef(false);

  // Only the account page loads the profile; load it here when it is missing.
  useEffect(() => {
    if (!accessToken || profile || profileLoading || requestedRef.current) return;
    requestedRef.current = true;
    void fetchProfile();
  }, [accessToken, profile, profileLoading, fetchProfile]);

  if (done) {
    return (
      <section className="set-password-card is-done" role="status">
        <CheckCircle2 size={18} aria-hidden="true" />
        <div>
          <b>Password set</b>
          <p>You can now also sign in with your email and password.</p>
        </div>
      </section>
    );
  }

  // Shown only when the API says the account has no password (UserProfile.hasPassword = false).
  if (!profile || profile.passwordAvailable !== false) return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (savingRef.current) return;
    setError('');
    if (!password) { setError('Enter a new password.'); return; }
    const policyError = validatePassword(password);
    if (policyError) { setError(policyError); return; }
    if (password !== confirm) { setError('The passwords do not match.'); return; }
    savingRef.current = true;
    setSaving(true);
    try {
      await setPassword(password);
      setPasswordValue('');
      setConfirm('');
      setDone(true);
      onPasswordSet?.();
    } catch (err: unknown) {
      const status = (err as { status?: unknown } | null)?.status;
      const code = errorCodeOf(err);
      if (code === 'CURRENT_PASSWORD_INCORRECT') {
        setError('Your account already has a password. Use Change password instead.');
      } else if (status === 400) {
        setError(newPasswordFieldError(err) || 'This password does not meet the requirements. Please choose another.');
      } else if (status === 401) {
        setError('Your session has expired. Please sign in again.');
      } else if (status === undefined && err instanceof TypeError) {
        setError('We could not reach the store. Check your connection and try again.');
      } else {
        setError('We could not set your password. Please try again.');
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <section className="set-password-card" aria-labelledby="set-password-title">
      <div className="set-password-head">
        <span className="set-password-icon"><KeyRound size={17} aria-hidden="true" /></span>
        <div>
          <h3 id="set-password-title">Set Your Password</h3>
          <p>You are currently using passwordless sign-in. Set a password to make future sign-ins easier.</p>
        </div>
      </div>
      <form className="set-password-form" onSubmit={submit} noValidate>
        <label className="field">
          New Password
          <span className="set-password-input">
            <input
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              maxLength={64}
              onChange={(event) => { setPasswordValue(event.target.value); setError(''); }}
              disabled={saving}
              required
            />
            <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </span>
        </label>
        <label className="field">
          Confirm New Password
          <input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirm}
            maxLength={64}
            onChange={(event) => { setConfirm(event.target.value); setError(''); }}
            disabled={saving}
            required
          />
        </label>
        <p className="set-password-hint">At least 10 characters with an uppercase letter, a lowercase letter, a number and a symbol.</p>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <div className="set-password-actions">
          <button className="btn primary" type="submit" disabled={saving}>
            {saving ? <><Loader2 className="spin" size={14} /> Saving…</> : 'Set Password'}
          </button>
        </div>
      </form>
    </section>
  );
}
