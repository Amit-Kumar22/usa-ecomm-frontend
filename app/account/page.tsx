'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { accountService } from '../../services/account.service';

export default function ProfilePage() {
  const { user, accessToken } = useAuth();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setFullName(user?.fullName || '');
    setPhone(user?.phone || '');
    accountService.profile(accessToken).then((raw: any) => {
      const p = raw?.data ?? raw;
      if (p) { setFullName(p.fullName ?? user?.fullName ?? ''); setPhone(p.phone ?? user?.phone ?? ''); }
    }).catch(() => { /* profile endpoint optional */ });
  }, [user, accessToken]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(''); setMsg('');
    try {
      await accountService.updateProfile({ fullName, phone }, accessToken);
      setMsg('Profile updated');
    } catch (err: any) {
      setError(err?.message || 'Update failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="account-card">
      <h2>My Profile</h2>
      <form className="account-grid" onSubmit={save}>
        <label className="field">Full name<input value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
        <label className="field">Email<input value={user?.email || ''} disabled /></label>
        <label className="field">Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
        <label className="field">Role<input value={user?.role || ''} disabled /></label>
        {error && <div className="auth-error">{error}</div>}
        {msg && <div className="auth-success">{msg}</div>}
        <div className="btn-row" style={{ gridColumn: '1 / -1' }}>
          <button className="btn primary" disabled={loading}>{loading ? 'Saving...' : 'Save changes'}</button>
        </div>
      </form>
    </div>
  );
}