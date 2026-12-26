'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Mail,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { addressService } from '../../../services/address.service';
import { addressErrorMessage, addressTypeLabel, sortAddressesDefaultFirst } from '../../../lib/address';
import AddressTypeIcon from '../../../components/address/AddressTypeIcon';
import AddressVerificationBadge from '../../../components/address/AddressVerificationBadge';
import SetPasswordCard from '../../../components/account/SetPasswordCard';
import type { Address } from '../../../types/address.types';

export default function ProfilePage() {
  const {
    accessToken,
    profile,
    profileLoading,
    updateProfile,
    updateMarketingConsent,
  } = useAuth();
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState<boolean | null>(null);
  const [savingConsent, setSavingConsent] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [addressesError, setAddressesError] = useState('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, message });
    toastTimer.current = setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, 4000);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    setFullName(profile?.fullName || '');
    setPhone(profile?.phone || '');
    setMarketingOptIn(profile?.marketingConsent ?? null);
  }, [profile?.fullName, profile?.phone, profile?.marketingConsent]);

  const loadAddresses = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      setAddresses([]);
      setAddressesError('Please sign in again to view your saved addresses.');
      setAddressesLoading(false);
      return;
    }

    setAddressesLoading(true);
    setAddressesError('');
    try {
      const savedAddresses = await addressService.list(accessToken, signal);
      if (!signal?.aborted) setAddresses(sortAddressesDefaultFirst(savedAddresses));
    } catch (error: unknown) {
      if (!signal?.aborted) {
        setAddressesError(addressErrorMessage(error, 'Could not load your saved addresses.'));
      }
    } finally {
      if (!signal?.aborted) setAddressesLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    const controller = new AbortController();
    void loadAddresses(controller.signal);
    return () => controller.abort();
  }, [loadAddresses]);

  const phoneError = phone.trim() && !/^\+?[0-9\s\-()]{7,}$/.test(phone.trim())
    ? 'Please enter a valid phone number.'
    : '';
  const isValid = fullName.trim().length >= 2 && !phoneError;

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValid) return;

    setSavingProfile(true);
    try {
      await updateProfile({ fullName: fullName.trim(), phone: phone.trim() });
      showToast('success', 'Your profile has been updated.');
    } catch (error: unknown) {
      showToast('error', error instanceof Error ? error.message : 'Unable to update your profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleMarketingChange = async (optIn: boolean) => {
    if (savingConsent || !accessToken) return;
    const previousValue = marketingOptIn;
    setMarketingOptIn(optIn);
    setSavingConsent(true);
    try {
      const savedValue = await updateMarketingConsent(optIn);
      if (savedValue === null) throw new Error('Unable to update marketing preferences.');
      setMarketingOptIn(savedValue);
      showToast('success', `Marketing emails ${savedValue ? 'enabled' : 'disabled'}.`);
    } catch (error: unknown) {
      setMarketingOptIn(previousValue);
      showToast('error', error instanceof Error ? error.message : 'Unable to update marketing preferences.');
    } finally {
      setSavingConsent(false);
    }
  };

  const email = profile?.email || '';

  return (
    <div className="profile-settings-page">
      <header className="profile-settings-header">
        <div>
          <p className="eyebrow">Account</p>
          <h1>Profile &amp; settings</h1>
          <p className="muted">Manage your personal information, addresses, and preferences.</p>
        </div>
      </header>

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      <SetPasswordCard onPasswordSet={() => showToast('success', 'Your password has been set.')} />

      <section className="profile-settings-section" aria-labelledby="profile-information-heading">
        <div className="profile-settings-section-head">
          <div>
            <h2 id="profile-information-heading">Personal information</h2>
            <p className="muted">Keep your contact details up to date.</p>
          </div>
          {profile?.passwordAvailable !== false && (
            <Link className="profile-settings-text-link" href="/account/security">
              Change password <ChevronRight size={15} />
            </Link>
          )}
        </div>

        <form className="profile-settings-form" onSubmit={handleSave}>
          <label className="field">
            Full name
            <input
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Your full name"
              autoComplete="name"
              maxLength={100}
              required
            />
          </label>
          <label className="field">
            Email address
            <span className="profile-settings-input-icon"><Mail size={15} /></span>
            <input value={email} readOnly disabled aria-label="Email address (cannot be changed)" />
          </label>
          <label className="field">
            Phone number
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+1 (415) 555-0123"
              autoComplete="tel"
              maxLength={30}
              aria-invalid={Boolean(phoneError)}
            />
            {phoneError && <span className="field-hint profile-settings-error">{phoneError}</span>}
          </label>
          <div className="profile-settings-form-actions">
            <button type="submit" className="btn primary" disabled={savingProfile || profileLoading || !isValid}>
              {savingProfile && <RefreshCw size={15} />}
              {savingProfile ? 'Saving…' : 'Save changes'}
            </button>
            <span className="muted">Email address cannot be changed here.</span>
          </div>
        </form>
      </section>

      <section className="profile-settings-section" aria-labelledby="profile-addresses-heading">
        <div className="profile-settings-section-head">
          <div>
            <h2 id="profile-addresses-heading">Saved addresses</h2>
            <p className="muted">Choose where you would like your orders delivered.</p>
          </div>
          <Link className="profile-settings-text-link" href="/account/addresses">
            Manage addresses <ChevronRight size={15} />
          </Link>
        </div>

        {addressesError ? (
          <div className="profile-settings-message profile-settings-message-error" role="alert">
            <span>{addressesError}</span>
            <button type="button" className="btn ghost small" onClick={() => void loadAddresses()}>
              <RefreshCw size={14} /> Retry
            </button>
          </div>
        ) : addressesLoading ? (
          <div className="profile-settings-addresses" aria-label="Loading saved addresses">
            <span className="skeleton profile-settings-address-skeleton" />
            <span className="skeleton profile-settings-address-skeleton" />
          </div>
        ) : addresses.length === 0 ? (
          <div className="profile-settings-empty">
            <MapPin size={19} />
            <span>No saved addresses yet.</span>
            <Link href="/account/addresses">Add an address</Link>
          </div>
        ) : (
          <div className="profile-settings-addresses">
            {addresses.slice(0, 2).map((address) => (
              <article className="profile-settings-address" key={address.publicId}>
                <div className="profile-settings-address-icon"><AddressTypeIcon size={17} type={address.addressType} /></div>
                <div className="profile-settings-address-content">
                  <div className="profile-settings-address-title">
                    <strong>{address.fullName || 'Recipient'}</strong>
                    <span>{addressTypeLabel(address.addressType)}</span>
                    {address.defaultAddress && <span className="profile-settings-default">Default</span>}
                    <AddressVerificationBadge status={address.verificationStatus} />
                  </div>
                  <p>{[address.line1, address.line2, address.city, address.state, address.zip].filter(Boolean).join(', ')}</p>
                  {address.phone && <small>{address.phone}</small>}
                </div>
                <Link
                  className="profile-settings-address-edit"
                  href="/account/addresses"
                  aria-label={`Edit address for ${address.fullName || 'recipient'}`}
                >
                  Manage
                </Link>
              </article>
            ))}
            {addresses.length > 2 && (
              <Link className="profile-settings-more-link" href="/account/addresses">
                View all {addresses.length} addresses
              </Link>
            )}
          </div>
        )}
      </section>

      <section className="profile-settings-section" aria-labelledby="profile-notifications-heading">
        <div className="profile-settings-section-head">
          <div>
            <h2 id="profile-notifications-heading">Notifications</h2>
            <p className="muted">Choose the updates you would like to receive.</p>
          </div>
        </div>
        <div className="profile-settings-preference">
          <div>
            <strong>Order updates by email</strong>
            <p>Important updates about your orders and deliveries.</p>
          </div>
          <span className="profile-settings-always-on">Always on</span>
        </div>
        <div className="profile-settings-preference">
          <div>
            <strong>Marketing emails</strong>
            <p>Product news, offers, and occasional updates.</p>
          </div>
          <label className="toggle profile-settings-toggle">
            <input
              type="checkbox"
              checked={marketingOptIn === true}
              onChange={(event) => void handleMarketingChange(event.target.checked)}
              disabled={savingConsent || marketingOptIn === null || !accessToken}
              aria-label="Receive marketing emails"
            />
            <span className="toggle-slider" />
          </label>
        </div>
      </section>

      <section className="profile-settings-section" aria-labelledby="profile-alerts-heading">
        <div className="profile-settings-section-head">
          <div>
            <h2 id="profile-alerts-heading">Wishlist &amp; product alerts</h2>
            <p className="muted">View and manage products you have saved.</p>
          </div>
          <Link className="profile-settings-text-link" href="/account/wishlist">
            Open wishlist <ChevronRight size={15} />
          </Link>
        </div>
        <div className="profile-settings-info">
          Get notified when sold-out products are back.{' '}
          <Link className="profile-settings-text-link" href="/account/stock-alerts">
            My stock alerts <ChevronRight size={15} />
          </Link>
        </div>
      </section>

      <section className="profile-settings-section profile-settings-danger" aria-labelledby="profile-delete-heading">
        <div className="profile-settings-section-head">
          <div>
            <h2 id="profile-delete-heading">Delete account</h2>
            <p className="muted">Permanently remove your account and its personal data.</p>
          </div>
          <ShieldAlert size={20} aria-hidden="true" />
        </div>
        <div className="profile-settings-delete-row">
          <p>This action cannot be undone. You will be asked to confirm your password before deletion.</p>
          <Link className="btn danger profile-settings-delete-button" href="/account/privacy">
            <Trash2 size={15} /> Delete account
          </Link>
        </div>
      </section>
    </div>
  );
}
