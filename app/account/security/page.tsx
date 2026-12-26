'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { validatePassword } from '../../../components/auth/RegisterForm';
import SetPasswordCard from '../../../components/account/SetPasswordCard';

export default function SecurityPage() {
  const { accessToken, changePassword, logout, logoutAll, profile, profileLoading, fetchProfile } = useAuth();
  const profileRequested = useRef(false);
  // Password-less accounts have no current password to type: they set one instead.
  const passwordless = profile?.passwordAvailable === false;

  useEffect(() => {
    if (!accessToken || profile || profileLoading || profileRequested.current) return;
    profileRequested.current = true;
    void fetchProfile();
  }, [accessToken, profile, profileLoading, fetchProfile]);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(''); setMsg('');
    const pwErr = validatePassword(next);
    if (pwErr) { setError(pwErr); return; }
    if (next !== confirm) { setError('Passwords do not match'); return; }
    setLoading(true);
    try {
      await changePassword(current, next);
      setMsg('Password changed. Other sessions may require signing in again.');
      setCurrent(''); setNext(''); setConfirm('');
    } catch (err: any) {
      setError(err?.message || 'Unable to change password');
    } finally { setLoading(false); }
  };

  return (
    <div className="account-card">
      <h2>Security</h2>
      {passwordless ? <SetPasswordCard /> : (
      <form className="account-grid" onSubmit={submit} style={{ maxWidth: 520 }}>
        <label className="field" style={{ gridColumn: '1 / -1' }}>Current password<input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required /></label>
        <label className="field">New password<input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" required /></label>
        <label className="field">Confirm new password<input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required /></label>
        {error && <div className="auth-error" style={{ gridColumn: '1 / -1' }}>{error}</div>}
        {msg && <div className="auth-success" style={{ gridColumn: '1 / -1' }}>{msg}</div>}
        <div className="btn-row" style={{ gridColumn: '1 / -1' }}>
          <button className="btn primary" disabled={loading}>{loading ? 'Saving...' : 'Change password'}</button>
        </div>
      </form>
      )}

      <div className="panel mt" style={{ marginTop: 24 }}>
        <h3 style={{ marginTop: 0 }}>Sessions</h3>
        <p className="muted">Sign out of all devices. This revokes every active session.</p>
        <div className="btn-row">
          <button className="btn danger" style={{ background: '#fdecec', color: '#b42318' }} onClick={() => logoutAll()}>Logout all devices</button>
          <button className="btn ghost" onClick={logout}>Logout</button>
        </div>
      </div>
    </div>
  );
}