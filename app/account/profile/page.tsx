'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Mail, Phone, RefreshCw, User } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';

export default function ProfilePage() {
  const { profile, profileLoading, updateProfile, fetchProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => { setToast(null); toastTimer.current = null; }, 4000);
  }, []);

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const phoneError = phone.trim() && !/^\+?[0-9\s\-()]{7,}$/.test(phone.trim())
    ? 'Please enter a valid phone number.'
    : '';

  const isValid = fullName.trim().length >= 2 && !phoneError;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    setSaving(true);
    try {
      await updateProfile({ fullName: fullName.trim(), phone: phone.trim() || '' });
      showToast('success', 'Your profile has been updated.');
    } catch (err: unknown) {
      showToast('error', err instanceof Error ? err.message : 'Unable to update your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFullName(profile?.fullName || '');
    setPhone(profile?.phone || '');
  };

  const email = profile?.email || '';

  return (
    <section className="account-card profile-page">
      <div className="profile-head">
        <div>
          <p className="eyebrow">Personal information</p>
          <h1>My Profile</h1>
          <p className="muted">Update your full name and phone number. Your email address is shown for reference.</p>
        </div>
        <Link href="/account" className="btn ghost">Back to account</Link>
      </div>

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      <form className="account-grid" onSubmit={handleSave} style={{ maxWidth: 700 }}>
        <div style={{ gridColumn: '1 / -1' }}>
          <label className="field">
            Full name
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              required
              maxLength={100}
            />
            <span className="field-hint">Used on orders and your account header.</span>
          </label>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label className="field">
            Email address
            <Mail size={14} style={{ marginRight: '6px' }} />
            <input value={email} disabled readOnly />
            <span className="field-hint">Email cannot be changed from this page.</span>
          </label>
        </div>
        <div style={{ gridColumn: '1 / -1' }}>
          <label className="field">
            Phone number
            <Phone size={14} style={{ marginRight: '6px' }} />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 (415) 555-0123"
              maxLength={30}
            />
            {phoneError && <span className="field-hint" style={{ color: '#b42318' }}>{phoneError}</span>}
          </label>
        </div>
        <div className="btn-row" style={{ gridColumn: '1 / -1', marginTop: 8 }}>
          <button type="button" className="btn ghost" onClick={handleCancel} disabled={saving}>Cancel</button>
          <button type="submit" className="btn primary" disabled={saving || !isValid}>
            {saving ? <RefreshCw size={16} /> : null}
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>

      <div className="profile-note mt">
        <span><CheckCircle2 size={14} style={{ marginRight: '6px' }} /></span>
        Changes are saved to your account immediately and will appear in the navbar without signing out.
      </div>
    </section>
  );
}
