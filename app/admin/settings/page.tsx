'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { adminSettingsService } from '../../../services/admin/admin-settings.service';
import { adminPageService } from '../../../services/admin/admin-page.service';
import { toAdminError } from '../../../lib/admin-api-errors';
import type { AdminPageSummary } from '../../../types/page.types';
import type { StoreSettings } from '../../../types/store.types';

type TabId = 'store' | 'company' | 'exchange' | 'pages';

const TABS: { id: TabId; label: string }[] = [
  { id: 'store', label: 'Store' },
  { id: 'company', label: 'Company & Export' },
  { id: 'exchange', label: 'Exchange Rates' },
  { id: 'pages', label: 'Pages' },
];

function StoreTab() {
  const { accessToken } = useAuth();
  const [minOrderValue, setMinOrderValue] = useState('');
  const [freeShippingThreshold, setFreeShippingThreshold] = useState('');
  const [reservationTtlMinutes, setReservationTtlMinutes] = useState('');
  const [supportWhatsapp, setSupportWhatsapp] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeType, setNoticeType] = useState<'error' | 'info' | 'success'>('info');
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    adminSettingsService.getStoreSettings(accessToken)
      .then((data) => {
        if (cancelled) return;
        setSettings(data);
        setMinOrderValue(formatMoneyForInput(data.minOrderValue));
        setFreeShippingThreshold(formatMoneyForInput(data.freeShippingThreshold));
        setReservationTtlMinutes(String(data.reservationTtlMinutes ?? ''));
        setSupportWhatsapp(data.supportWhatsapp ?? '');
        setSupportEmail(data.supportEmail ?? '');
      })
      .catch((err) => {
        if (!cancelled) {
          const adminErr = toAdminError(err, 'Could not load current store settings.');
          setLoadError(adminErr.message);
          if (adminErr.status === 401 || adminErr.status === 403) {
            setNoticeType('error');
            setNotice(adminErr.message);
          }
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [accessToken]);

  function formatMoneyForInput(money: StoreSettings['freeShippingThreshold'] | null | undefined): string {
    if (!money) return '';
    const value = money.amountMinor / 100;
    return String(value);
  }

  function parseAmount(value: string): number {
    const trimmed = value.trim();
    if (!trimmed) return 0;
    return parseFloat(trimmed);
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    setFieldErrors({});

    const min = minOrderValue.trim();
    const free = freeShippingThreshold.trim();
    const ttl = reservationTtlMinutes.trim();
    const email = supportEmail.trim();
    const whatsapp = supportWhatsapp.trim();

    const nextErrors: Record<string, string> = {};
    let hasError = false;

    if (!min || isNaN(parseFloat(min)) || parseFloat(min) < 0) {
      nextErrors.minOrderValue = 'Enter a valid non-negative amount.';
      hasError = true;
    }
    if (!free || isNaN(parseFloat(free)) || parseFloat(free) < 0) {
      nextErrors.freeShippingThreshold = 'Enter a valid non-negative amount.';
      hasError = true;
    }
    const ttlNum = parseFloat(ttl);
    if (!ttl || !Number.isInteger(ttlNum) || ttlNum < 0) {
      nextErrors.reservationTtlMinutes = 'Enter a valid non-negative whole number (minutes).';
      hasError = true;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.supportEmail = 'Enter a valid support email address.';
      hasError = true;
    }
    if (!whatsapp || !/^\+[1-9]\d{1,14}$/.test(whatsapp)) {
      nextErrors.supportWhatsapp = 'Enter a valid phone number with country code (e.g., +1234567890).';
      hasError = true;
    }

    if (hasError) {
      setFieldErrors(nextErrors);
      setNoticeType('error');
      setNotice('Please correct the highlighted fields and try again.');
      return;
    }

    setSaving(true);
    try {
      await adminSettingsService.updateStoreSettings({
        freeShippingThreshold: parseAmount(free),
        minOrderValue: parseAmount(min),
        reservationTtlMinutes: ttlNum,
        supportEmail: email,
        supportWhatsapp: whatsapp,
      }, accessToken);

      setNoticeType('success');
      setNotice('Store settings saved successfully.');

      const updated = await adminSettingsService.getStoreSettings(accessToken);
      setSettings(updated);
      setMinOrderValue(formatMoneyForInput(updated.minOrderValue));
      setFreeShippingThreshold(formatMoneyForInput(updated.freeShippingThreshold));
      setReservationTtlMinutes(String(updated.reservationTtlMinutes ?? ''));
      setSupportWhatsapp(updated.supportWhatsapp ?? '');
      setSupportEmail(updated.supportEmail ?? '');
    } catch (err) {
      const adminErr = toAdminError(err, 'Failed to save store settings. Please try again.');
      setNoticeType('error');
      setNotice(adminErr.message);
      if (adminErr.details && adminErr.details.length > 0) {
        const parsed: Record<string, string> = {};
        for (const detail of adminErr.details) {
          const match = detail.match(/^([^:]+):\s*(.+)$/);
          if (match) {
            const key = match[1].trim().toLowerCase().replace(/\s+/g, '');
            parsed[key] = match[2];
          }
        }
        setFieldErrors(parsed);
      }
    } finally {
      setSaving(false);
    }
  };

  const isDefault = settings ? !settings.saved : false;

  return (
    <section className="settings-panel" aria-label="Store settings">
      {loadError && <div className="settings-note settings-note-error">{loadError}</div>}
      {notice && (
        <div className={`settings-note ${noticeType === 'error' ? 'settings-note-error' : noticeType === 'success' ? 'settings-note-info' : 'settings-note-info'}`}>{notice}</div>
      )}
      {isDefault && (
        <div className="settings-note settings-note-info">
          These are server default values currently in force. They have not been saved by an admin yet.
        </div>
      )}
      <form onSubmit={handleSave} noValidate>
        <div className="settings-form-grid">
          <div className="settings-section">
            <h3 className="settings-section-title">Order Settings</h3>
            <p className="settings-section-desc">Controls minimum purchase amount for new checkouts.</p>
            <label className="settings-field">
              <span>Minimum Order Value</span>
              <input
                type="text"
                inputMode="decimal"
                value={minOrderValue}
                onChange={(e) => setMinOrderValue(e.target.value)}
                placeholder="0.00"
                disabled={loading || saving}
                aria-invalid={!!fieldErrors.minOrderValue}
              />
              <span className="settings-field-currency">USD</span>
              {fieldErrors.minOrderValue && <span className="settings-field-error">{fieldErrors.minOrderValue}</span>}
              <span className="settings-field-help">Minimum cart total required to place an order.</span>
            </label>
          </div>
          <div className="settings-section">
            <h3 className="settings-section-title">Shipping Settings</h3>
            <p className="settings-section-desc">Controls free shipping eligibility for new checkouts.</p>
            <label className="settings-field">
              <span>Free Shipping Threshold</span>
              <input
                type="text"
                inputMode="decimal"
                value={freeShippingThreshold}
                onChange={(e) => setFreeShippingThreshold(e.target.value)}
                placeholder="0.00"
                disabled={loading || saving}
                aria-invalid={!!fieldErrors.freeShippingThreshold}
              />
              <span className="settings-field-currency">USD</span>
              {fieldErrors.freeShippingThreshold && <span className="settings-field-error">{fieldErrors.freeShippingThreshold}</span>}
              <span className="settings-field-help">Orders at or above this amount ship free.</span>
            </label>
          </div>
          <div className="settings-section">
            <h3 className="settings-section-title">Inventory Reservation Settings</h3>
            <p className="settings-section-desc">Controls how long stock is held during checkout.</p>
            <label className="settings-field">
              <span>Reservation TTL (minutes)</span>
              <input
                type="text"
                inputMode="numeric"
                value={reservationTtlMinutes}
                onChange={(e) => setReservationTtlMinutes(e.target.value)}
                placeholder="15"
                disabled={loading || saving}
                aria-invalid={!!fieldErrors.reservationTtlMinutes}
              />
              <span className="settings-field-currency">minutes</span>
              {fieldErrors.reservationTtlMinutes && <span className="settings-field-error">{fieldErrors.reservationTtlMinutes}</span>}
              <span className="settings-field-help">Stock remains reserved during checkout for this many minutes.</span>
            </label>
          </div>
          <div className="settings-section">
            <h3 className="settings-section-title">Customer Support Settings</h3>
            <p className="settings-section-desc">Contact details shown to customers for help.</p>
            <label className="settings-field">
              <span>Support Email</span>
              <input
                type="email"
                value={supportEmail}
                onChange={(e) => setSupportEmail(e.target.value)}
                placeholder="support@example.com"
                disabled={loading || saving}
                aria-invalid={!!fieldErrors.supportEmail}
              />
              {fieldErrors.supportEmail && <span className="settings-field-error">{fieldErrors.supportEmail}</span>}
              <span className="settings-field-help">Customer support email address displayed on the store.</span>
            </label>
            <label className="settings-field">
              <span>Support WhatsApp</span>
              <input
                type="tel"
                value={supportWhatsapp}
                onChange={(e) => setSupportWhatsapp(e.target.value)}
                placeholder="+1234567890"
                disabled={loading || saving}
                aria-invalid={!!fieldErrors.supportWhatsapp}
              />
              {fieldErrors.supportWhatsapp && <span className="settings-field-error">{fieldErrors.supportWhatsapp}</span>}
              <span className="settings-field-help">WhatsApp contact with country code (e.g., +1234567890).</span>
            </label>
          </div>
        </div>
        {settings && (
          <div className="settings-updated">
            <span className="settings-updated-label">Last Updated:</span>
            <span className="settings-updated-value">
              {new Date(settings.updatedAt).toLocaleString()}
            </span>
            {isDefault && <span className="settings-updated-default">(server defaults)</span>}
          </div>
        )}
        <div className="settings-panel-actions">
          <button type="submit" className="settings-save-btn" disabled={loading || saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </section>
  );
}

function PlaceholderTab({ title }: { title: string }) {
  return (
    <section className="settings-panel" aria-label={title}>
      <p className="settings-placeholder-text">
        {title} settings API is not available in the frontend services yet. This section will be connected here without changing the existing setup.
      </p>
    </section>
  );
}

function PagesTab() {
  const { accessToken } = useAuth();
  const [pages, setPages] = useState<AdminPageSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    adminPageService.getAdminPages(accessToken)
      .then((data) => { if (!cancelled) setPages(data); })
      .catch(() => { if (!cancelled) setError('Failed to load pages.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [accessToken]);

  return (
    <section className="settings-panel" aria-label="Pages">
      {error && <div className="settings-note settings-note-error">{error}</div>}
      <div className="settings-pages">
        {loading ? <p className="settings-placeholder-text">Loading pages...</p> :
          pages.length === 0 ? <p className="settings-placeholder-text">No pages available.</p> :
          pages.map((page) => (
            <div className="settings-page-row" key={page.slug}>
              <div className="settings-page-row-main">
                <strong>{page.title}</strong>
                <span>/pages/{page.slug}</span>
              </div>
              <span className={`badge ${page.published ? 'green' : 'saffron'}`}>
                {page.published ? 'Published' : 'Draft'}
              </span>
              <span className="settings-page-updated">
                {page.updatedAt ? new Date(page.updatedAt).toLocaleDateString() : ''}
              </span>
              <Link className="settings-page-edit" href={`/admin/pages/${encodeURIComponent(page.slug)}`}>
                Edit
              </Link>
            </div>
          ))}
      </div>
    </section>
  );
}

function SettingsInner() {
  const { user, logout, logoutAll } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>('store');

  return (
    <div className="settings-page">
      <div className="settings-page-head">
        <h1>Settings &amp; Pages</h1>
      </div>

      <div className="settings-tabs" role="tablist" aria-label="Settings sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`settings-tab ${activeTab === tab.id ? 'settings-tab-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'store' && <StoreTab />}
      {activeTab === 'company' && <PlaceholderTab title="Company & Export" />}
      {activeTab === 'exchange' && <PlaceholderTab title="Exchange Rates" />}
      {activeTab === 'pages' && <PagesTab />}

      <section className="settings-panel settings-account-panel" aria-label="Admin account">
        <div className="settings-account-head">
          <h3>Admin account</h3>
          <span className="badge green">{user?.role}</span>
        </div>
        <div className="data-list">
          <div className="data-row">
            <div>
              <b>{user?.fullName || 'Administrator'}</b>
              <small>{user?.email}</small>
            </div>
          </div>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="btn danger"
            style={{ background: '#fdecec', color: '#b42318' }}
            onClick={() => logoutAll()}
          >
            Logout all devices
          </button>
          <button type="button" className="btn ghost" onClick={logout}>
            Logout
          </button>
        </div>
      </section>
    </div>
  );
}

export default function AdminSettingsPage() {
  return <AdminLayout><SettingsInner /></AdminLayout>;
}
