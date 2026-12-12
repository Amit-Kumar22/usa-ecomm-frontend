'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import { getPublicStoreInfo } from '../../../services/public/public-store.service';
import { adminPageService } from '../../../services/admin/admin-page.service';
import type { AdminPageSummary } from '../../../types/page.types';

type TabId = 'store' | 'company' | 'exchange' | 'pages';

const TABS: { id: TabId; label: string }[] = [
  { id: 'store', label: 'Store' },
  { id: 'company', label: 'Company & Export' },
  { id: 'exchange', label: 'Exchange Rates' },
  { id: 'pages', label: 'Pages' },
];

function StoreTab() {
  const [minOrderValue, setMinOrderValue] = useState('');
  const [freeShippingThreshold, setFreeShippingThreshold] = useState('');
  const [supportWhatsapp, setSupportWhatsapp] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [noticeType, setNoticeType] = useState<'error' | 'info'>('info');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getPublicStoreInfo(true)
      .then((info) => {
        if (cancelled) return;
        setMinOrderValue(info.minOrderValue?.amount ?? '');
        setFreeShippingThreshold(info.freeShippingThreshold?.amount ?? '');
        setSupportWhatsapp(info.supportWhatsapp ?? '');
        setSupportEmail(info.supportEmail ?? '');
      })
      .catch(() => { if (!cancelled) setLoadError('Could not load current store settings.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice('');
    const min = minOrderValue.trim();
    const free = freeShippingThreshold.trim();
    if ((min && Number.isNaN(Number(min))) || (free && Number.isNaN(Number(free)))) {
      setNoticeType('error');
      setNotice('Minimum Order Value and Free Shipping Threshold must be valid numbers.');
      return;
    }
    if (supportEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail.trim())) {
      setNoticeType('error');
      setNotice('Please enter a valid Support Email.');
      return;
    }
    // No admin store-settings update endpoint exists in the frontend service
    // layer yet, so the save is intentionally not faked.
    setNoticeType('info');
    setNotice('Store settings update API is not available in the frontend services yet. Values shown are loaded from the live store info.');
  };

  return (
    <section className="settings-panel" aria-label="Store settings">
      {loadError && <div className="settings-note settings-note-error">{loadError}</div>}
      {notice && (
        <div className={`settings-note ${noticeType === 'error' ? 'settings-note-error' : 'settings-note-info'}`}>{notice}</div>
      )}
      <form onSubmit={handleSave} noValidate>
        <div className="settings-form-grid">
          <label className="settings-field">
            <span>Minimum Order Value</span>
            <input
              type="text"
              inputMode="decimal"
              value={minOrderValue}
              onChange={(e) => setMinOrderValue(e.target.value)}
              placeholder="0.00"
              disabled={loading}
            />
          </label>
          <label className="settings-field">
            <span>Free Shipping Threshold</span>
            <input
              type="text"
              inputMode="decimal"
              value={freeShippingThreshold}
              onChange={(e) => setFreeShippingThreshold(e.target.value)}
              placeholder="0.00"
              disabled={loading}
            />
          </label>
          <label className="settings-field">
            <span>WhatsApp Support Number</span>
            <input
              type="tel"
              value={supportWhatsapp}
              onChange={(e) => setSupportWhatsapp(e.target.value)}
              placeholder="+1 ..."
              disabled={loading}
            />
          </label>
          <label className="settings-field">
            <span>Support Email</span>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              placeholder="support@example.com"
              disabled={loading}
            />
          </label>
        </div>
        <div className="settings-panel-actions">
          <button type="submit" className="settings-save-btn" disabled={loading}>
            Save Store Settings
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
