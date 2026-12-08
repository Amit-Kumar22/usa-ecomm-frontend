'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, Phone, RefreshCw, Shield, Trash2, User, Zap } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';

export default function PrivacyPage() {
  const { profile, profileLoading, deleteAccount, updateMarketingConsent, accessToken, logout } = useAuth();
  const [marketingOptIn, setMarketingOptIn] = useState<boolean | null>(null);
  const [savingConsent, setSavingConsent] = useState(false);
  const [consentToast, setConsentToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const consentToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Delete account modal state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const consentToastTimerRef = consentToastTimer;

  const showConsentToast = useCallback((type: 'success' | 'error', message: string) => {
    if (consentToastTimerRef.current) clearTimeout(consentToastTimerRef.current);
    setConsentToast({ type, message });
    consentToastTimerRef.current = setTimeout(() => { setConsentToast(null); consentToastTimerRef.current = null; }, 4000);
  }, []);

  useEffect(() => () => { if (consentToastTimerRef.current) clearTimeout(consentToastTimerRef.current); }, []);

  useEffect(() => {
    setMarketingOptIn(profile?.marketingConsent ?? null);
  }, [profile?.marketingConsent]);

  const handleConsentChange = async () => {
    if (marketingOptIn === null || !accessToken) return;
    setSavingConsent(true);
    try {
      const consent = await updateMarketingConsent(marketingOptIn);
      if (consent !== null) {
        setMarketingOptIn(consent);
        showConsentToast('success', `Marketing emails ${consent ? 'enabled' : 'disabled'}.`);
      }
    } catch (err: unknown) {
      setMarketingOptIn((prev) => prev === null ? null : !marketingOptIn);
      showConsentToast('error', err instanceof Error ? err.message : 'Unable to update marketing preferences.');
    } finally {
      setSavingConsent(false);
    }
  };

  const openDelete = () => {
    setDeleteOpen(true);
    setDeletePassword('');
    setDeleteError('');
  };

  const closeDelete = () => {
    if (deleting) return;
    setDeleteOpen(false);
    setDeletePassword('');
    setDeleteError('');
  };

  const confirmDelete = async () => {
    if (!deletePassword.trim()) {
      setDeleteError('Please enter your current password.');
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteAccount(deletePassword.trim());
    } catch (err: unknown) {
      setDeleting(false);
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete your account. Please try again.');
    }
  };

  const p = profile;
  const name = p?.fullName || '';
  const email = p?.email || '';
  const phone = p?.phone || '';
  const emailVerified = p?.emailVerified ?? false;
  const googleLinked = p?.googleLinked ?? false;
  const passwordAvailable = p?.passwordAvailable ?? true;
  const accountStatus = p?.accountStatus || 'Active';

  return (
    <section className="account-card privacy-page">
      <div className="privacy-head">
        <p className="eyebrow">Privacy &amp; security</p>
        <h1>Privacy Settings</h1>
        <p className="muted">Control how we use your information and manage your account.</p>
      </div>

      {/* Consent toast */}
      {consentToast && (
        <div className={`toast ${consentToast.type}`} role="status">
          {consentToast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{consentToast.message}</span>
        </div>
      )}

      {/* Account information */}
      <div className="privacy-section">
        <h2>Account information</h2>
        <p className="muted">Your core account details. Some fields can be updated in <a href="/account/profile" className="accent-link">Personal information</a>.</p>
        <div className="data-list">
          <div className="data-row">
            <div><b>Full name</b><span className="muted small">{name || '—'}</span></div>
            <div className="muted small">{email}</div>
          </div>
          <div className="data-row">
            <div><b>Email</b><span className="muted small">{emailVerified ? <span style={{ marginLeft: 6 }}>✓ verified</span> : null}</span></div>
            <div className="muted small">{googleLinked ? 'Google account linked' : 'Not linked'}</div>
          </div>
          <div className="data-row">
            <div><b>Phone</b></div>
            <div className="muted small">{phone || '—'}</div>
          </div>
          <div className="data-row">
            <div><b>Password</b></div>
            <div className="muted small">{passwordAvailable ? 'Set' : 'Not set'}</div>
          </div>
          <div className="data-row">
            <div><b>Account status</b></div>
            <div className="muted small"><span className={`badge ${accountStatus.toUpperCase() === 'ACTIVE' ? 'green' : 'gray'}`}>{accountStatus}</span></div>
          </div>
        </div>
      </div>

      {/* Marketing preferences */}
      <div className="privacy-section">
        <div className="section-head-row">
          <div>
            <h2>Marketing preferences</h2>
            <p className="muted">Choose whether to receive marketing emails and promotional communications from us.</p>
          </div>
          <label className="toggle">
            <input
              type="checkbox"
              checked={marketingOptIn === true}
              onChange={handleConsentChange}
              disabled={savingConsent || marketingOptIn === null}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>
        {savingConsent && (
          <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>Updating preference…</p>
        )}
        <p className="muted consent-note">
          When enabled, you may receive order updates, promotional offers, and newsletters.
          You can opt out at any time. Your choice is saved to your account.
        </p>
        {consentToast && <div className={`toast ${consentToast.type}`} role="status">{consentToast.message}</div>}
      </div>

      {/* Delete account */}
      <div className="privacy-section delete-section">
        <div className="section-head-row">
          <div>
            <h2>Delete your account</h2>
            <p className="muted">Permanently remove your account and all associated personal data.</p>
          </div>
        </div>
        <div className="delete-card">
          <div className="delete-icon">
            <Trash2 size={22} style={{ color: '#b42318' }} />
          </div>
          <div className="delete-body">
            <b>This action is permanent and cannot be undone.</b>
            <p className="muted">
              Deleting your account will remove your personal information, order history, saved addresses,
              and payment methods. You will not be able to recover your account or place orders using it.
              If you change your mind, you will need to create a new account.
            </p>
          </div>
          <button className="btn danger delete-btn" onClick={openDelete} disabled={deleting}>
            {deleting ? <Zap size={16} style={{ marginRight: 6 }} /> : null}
            {deleting ? 'Deleting account…' : 'Delete account'}
          </button>
        </div>
      </div>

      {/* Delete confirmation modal */}
      {deleteOpen && (
        <>
          <div className="modal-backdrop" onClick={closeDelete}></div>
          <div className="modal-delete">
            <div className="modal-header">
              <Shield size={24} style={{ color: '#b42318' }} />
              <h2>Delete your account?</h2>
            </div>
            <p className="modal-desc">
              Enter your current password to confirm. This permanently deletes your account and
              cannot be undone. You will be signed out and redirected to the homepage.
            </p>
            <form className="modal-form" onSubmit={(e) => { e.preventDefault(); void confirmDelete(); }}>
              <label className="field">
                Current password
                <input type="password" value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} autoComplete="current-password" required />
              </label>
              {deleteError && <div className="auth-error" style={{ gridColumn: '1 / -1' }}>{deleteError}</div>}
              <div className="btn-row" style={{ gridColumn: '1 / -1', marginTop: 6 }}>
                <button type="button" className="btn ghost" onClick={closeDelete} disabled={deleting}>Cancel</button>
                <button type="submit" className="btn danger" disabled={deleting || !deletePassword.trim()}>
                  {deleting ? <Zap size={16} style={{ marginRight: 6 }} /> : null}
                  {deleting ? 'Deleting…' : 'Delete my account'}
                </button>
              </div>
            </form>
          </div>
        </>
      )}
    </section>
  );
}
