'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminLayout from '../../../components/admin/AdminLayout';
import StoreSettingsForm from '../../../components/admin/settings/StoreSettingsForm';
import { useAuth } from '../../../context/AuthContext';
import { adminPageService } from '../../../services/admin/admin-page.service';
import type { AdminPageSummary } from '../../../types/page.types';

type TabId = 'store' | 'company' | 'exchange' | 'pages';

const TABS: { id: TabId; label: string }[] = [
  { id: 'store', label: 'Store' },
  { id: 'company', label: 'Company & Export' },
  { id: 'exchange', label: 'Exchange Rates' },
  { id: 'pages', label: 'Pages' },
];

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

      {activeTab === 'store' && <StoreSettingsForm />}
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
