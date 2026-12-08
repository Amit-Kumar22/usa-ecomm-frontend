'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Clock, Mail, ShieldCheck, Smartphone, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { accountService } from '../../services/account.service';
import type { CustomerProfile } from '../../types/customer-profile.types';

function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not available';
  try {
    return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return String(value);
  }
}

function statusTone(status: string): string {
  const s = String(status ?? '').toUpperCase();
  if (s === 'ACTIVE') return 'badge green';
  if (s === 'BLOCKED' || s === 'SUSPENDED') return 'badge red';
  if (s === 'PENDING') return 'badge saffron';
  return 'badge gray';
}

export default function AccountPage() {
  const { user, profile, profileLoading, fetchProfile, isAccountBlocked } = useAuth();
  const [error, setError] = useState('');
  const loadSeq = useRef(0);

  const loadProfile = useCallback(async () => {
    const seq = ++loadSeq.current;
    setError('');
    try {
      await fetchProfile();
      if (seq !== loadSeq.current) return;
    } catch (err: unknown) {
      if (seq !== loadSeq.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load your profile.');
    }
  }, [fetchProfile]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const p = profile;
  const name = String(p?.fullName || user?.fullName || user?.name || 'Customer');
  const email = String(p?.email || user?.email || '');
  const phone = String(p?.phone || user?.phone || '');
  const emailVerified = Boolean(p?.emailVerified ?? false);
  const googleLinked = Boolean(p?.googleLinked ?? false);
  const accountStatus = String(p?.accountStatus || user?.accountStatus || 'Active');
  const roles = Array.isArray(p?.roles) ? p?.roles as string[] : (user?.role ? [String(user.role)] : []);
  const createdAt = String(p?.createdAt || user?.createdAt || '');
  const lastLoginAt = (p?.lastLoginAt || user?.lastLoginAt || null) as string | null;
  const passwordAvailable = Boolean(p?.passwordAvailable ?? true);
  const marketingConsent = Boolean(p?.marketingConsent ?? false);

  const isBlocked = isAccountBlocked || accountStatus.toUpperCase() === 'BLOCKED' || accountStatus.toUpperCase() === 'SUSPENDED';

  return (
    <section className="account-card account-overview">
      <div className="overview-head">
        <div>
          <p className="eyebrow">Your account</p>
          <h1>My Account</h1>
          <p className="muted">Manage your profile, personal information, and privacy settings.</p>
        </div>
        {isBlocked ? (
          <span className="badge red">Account restricted</span>
        ) : (
          <Link href="/account/profile" className="btn primary">Edit Profile</Link>
        )}
      </div>

      {isBlocked && (
        <div className="auth-error account-restricted" role="alert">
          <span><AlertCircle size={16} /> Your account is currently restricted and some actions may be unavailable. Please contact support.</span>
        </div>
      )}

      {error && (
        <div className="auth-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn outline small" onClick={() => void loadProfile()}>Try again</button>
        </div>
      )}

      {(profileLoading || !p) && !error ? (
        <div className="overview-skeletons" aria-label="Loading profile">
          <div className="skeleton overview-skeleton wide" />
          <div className="skeleton overview-skeleton" />
          <div className="skeleton overview-skeleton" />
          <div className="skeleton overview-skeleton" />
        </div>
      ) : p ? (
        <>
          <div className="profile-header-card">
            <div className="profile-avatar">
              <User size={34} />
            </div>
            <div>
              <b className="profile-display-name">{name}</b>
              {email && <span className="profile-display-email">{email}</span>}
            </div>
          </div>

          <div className="overview-grid">
            <div className="overview-stat">
              <span className="overview-stat-label">Email</span>
              <span className="overview-stat-value">{email || '—'}</span>
              <span className={`badge ${emailVerified ? 'green' : 'gray'}`}>{emailVerified ? 'Verified' : 'Unverified'}</span>
            </div>
            <div className="overview-stat">
              <span className="overview-stat-label">Phone</span>
              <span className="overview-stat-value">{phone || '—'}</span>
              <Smartphone size={14} className="overview-stat-icon" />
            </div>
            <div className="overview-stat">
              <span className="overview-stat-label">Google linked</span>
              <span className={`badge ${googleLinked ? 'green' : 'gray'}`}>{googleLinked ? 'Yes' : 'No'}</span>
            </div>
            <div className="overview-stat">
              <span className="overview-stat-label">Password</span>
              <span className={`badge ${passwordAvailable ? 'green' : 'gray'}`}>{passwordAvailable ? 'Set' : 'Not set'}</span>
            </div>
          </div>

          <div className="overview-grid mt">
            <div className="overview-stat">
              <span className="overview-stat-label">Account status</span>
              <span className={`badge ${statusTone(accountStatus)}`}>{accountStatus}</span>
            </div>
            <div className="overview-stat">
              <span className="overview-stat-label">Roles</span>
              <span className="overview-stat-value">{roles.join(', ') || 'Customer'}</span>
            </div>
            <div className="overview-stat">
              <span className="overview-stat-label">Member since</span>
              <span className="overview-stat-value">{formatDate(createdAt)}</span>
            </div>
            <div className="overview-stat">
              <span className="overview-stat-label">Last login</span>
              <span className="overview-stat-value">{formatDate(lastLoginAt)}</span>
              <Clock size={14} className="overview-stat-icon" />
            </div>
          </div>

          <div className="account-actions mt">
            <div className="btn-row">
              <Link href="/account/profile" className="btn primary">
                <User size={16} /> Update personal information
              </Link>
              <Link href="/account/privacy" className="btn ghost">
                <ShieldCheck size={16} /> Privacy & marketing
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
