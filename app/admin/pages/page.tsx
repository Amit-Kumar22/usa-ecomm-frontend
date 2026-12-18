'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  FilePlus2,
  FileText,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { useAuth } from '../../../context/AuthContext';
import {
  getAdminPageBySlug,
  getAdminPages,
  updateAdminPage,
} from '../../../services/admin/admin-page.service';
import { invalidatePublicPagesCache } from '../../../services/public/public-store.service';
import {
  SUPPORTED_PAGES,
  type AdminPage,
  type AdminPageSummary,
} from '../../../types/page.types';
import PageStatusBadge from '../../../components/admin/pages/PageStatusBadge';
import PagePreviewModal from '../../../components/admin/pages/PagePreviewModal';
import PublishConfirmModal from '../../../components/admin/pages/PublishConfirmModal';
import {
  CmsAccessBlocked,
  formatCmsDate,
  getApiMessage,
  getApiStatus,
  useCmsToast,
} from '../../../components/admin/pages/cmsShared';

type StatusFilter = 'all' | 'published' | 'draft' | 'not-created';

interface PageRow extends AdminPageSummary {
  description: string;
}

function PagesInner() {
  const { accessToken } = useAuth();
  const { showToast, toastNode } = useCmsToast();
  const [rawPages, setRawPages] = useState<AdminPageSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [blockedStatus, setBlockedStatus] = useState<401 | 403 | null>(null);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // View modal state
  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState('');
  const [viewPage, setViewPage] = useState<AdminPage | null>(null);

  // Quick publish / unpublish confirmation
  const [toggleTarget, setToggleTarget] = useState<{
    row: PageRow;
    targetPublished: boolean;
  } | null>(null);
  const [toggling, setToggling] = useState(false);

  const handleAuthError = (err: unknown): boolean => {
    const status = getApiStatus(err);
    if (status === 401 || status === 403) {
      setBlockedStatus(status);
      return true;
    }
    return false;
  };

  const loadPages = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      setRawPages(await getAdminPages(accessToken));
    } catch (err: unknown) {
      const status = getApiStatus(err);
      if (status === 401 || status === 403) setBlockedStatus(status);
      else setError(getApiMessage(err, 'Failed to load website pages.'));
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadPages();
  }, [loadPages]);

  // The API returns all five pages; keep the fixed order and fill in a page
  // the response somehow omits as "not created" rather than dropping it.
  const rows = useMemo<PageRow[]>(() => {
    const bySlug = new Map(rawPages.map((p) => [p.slug, p]));
    return SUPPORTED_PAGES.map((meta) => {
      const remote = bySlug.get(meta.slug);
      const exists = remote?.exists ?? false;
      return {
        slug: meta.slug,
        title: remote?.title?.trim() || meta.defaultTitle,
        exists,
        published: Boolean(exists && remote?.published),
        updatedAt: remote?.updatedAt ?? null,
        description: meta.description,
      };
    });
  }, [rawPages]);

  const counts = useMemo(() => ({
    total: rows.length,
    published: rows.filter((r) => r.exists && r.published).length,
    draft: rows.filter((r) => r.exists && !r.published).length,
    notCreated: rows.filter((r) => !r.exists).length,
  }), [rows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !`${r.title} ${r.slug} ${r.description}`.toLowerCase().includes(q)) return false;
      if (statusFilter === 'published') return r.exists && r.published;
      if (statusFilter === 'draft') return r.exists && !r.published;
      if (statusFilter === 'not-created') return !r.exists;
      return true;
    });
  }, [rows, query, statusFilter]);

  const openView = async (row: PageRow) => {
    setViewOpen(true);
    setViewLoading(true);
    setViewError('');
    setViewPage(null);
    try {
      setViewPage(await getAdminPageBySlug(row.slug, accessToken));
    } catch (err: unknown) {
      if (handleAuthError(err)) {
        setViewOpen(false);
        return;
      }
      setViewError(getApiMessage(err, 'Failed to load the page.'));
    } finally {
      setViewLoading(false);
    }
  };

  const confirmToggleStatus = async () => {
    if (!toggleTarget || !accessToken) return;
    const { row, targetPublished } = toggleTarget;
    setToggling(true);

    try {
      // PUT replaces the whole page, so send the current content back unchanged.
      const detail = await getAdminPageBySlug(row.slug, accessToken);
      if (targetPublished && !detail.body?.trim()) {
        showToast('error', `"${detail.title || row.title}" has no content yet. Edit the page and add content before publishing.`);
        setToggleTarget(null);
        return;
      }

      await updateAdminPage(
        row.slug,
        {
          title: detail.title || row.title,
          body: detail.body || '',
          seoTitle: detail.seoTitle ?? '',
          seoDescription: detail.seoDescription ?? '',
          published: targetPublished,
        },
        accessToken,
      );

      invalidatePublicPagesCache();
      setToggleTarget(null);
      showToast(
        'success',
        targetPublished
          ? `"${row.title}" is now published on the website.`
          : `"${row.title}" was unpublished and moved to Draft.`,
      );
      await loadPages();
    } catch (err: unknown) {
      setToggleTarget(null);
      if (handleAuthError(err)) return;
      showToast(
        'error',
        getApiMessage(err, `Failed to ${targetPublished ? 'publish' : 'unpublish'} "${row.title}".`),
      );
    } finally {
      setToggling(false);
    }
  };

  const header = (
    <div className="cms-list-head">
      <div>
        <h1 className="page-title">Content pages</h1>
        <p className="page-sub" style={{ marginBottom: 0 }}>
          Create, edit and publish the About, Shipping, Refund, Privacy and Terms pages shown on the storefront.
        </p>
      </div>
      {!blockedStatus && (
        <button
          type="button"
          className="btn ghost small"
          onClick={loadPages}
          disabled={loading}
        >
          <RefreshCw size={14} className={loading ? 'spin' : undefined} /> Refresh
        </button>
      )}
    </div>
  );

  if (blockedStatus) {
    return (
      <>
        {header}
        <CmsAccessBlocked status={blockedStatus} />
      </>
    );
  }

  return (
    <>
      {header}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Pages</div>
          <div className="kpi-value">{loading ? '—' : counts.total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Published</div>
          <div className="kpi-value green">{loading ? '—' : counts.published}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Draft</div>
          <div className="kpi-value saffron">{loading ? '—' : counts.draft}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Not created</div>
          <div className="kpi-value" style={{ color: 'var(--muted)' }}>
            {loading ? '—' : counts.notCreated}
          </div>
        </div>
      </div>

      {error && (
        <div className="auth-error cms-inline-error">
          <span>{error}</span>
          <button type="button" className="btn ghost small" onClick={loadPages}>
            <RefreshCw size={13} /> Try again
          </button>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>Storefront pages ({filteredRows.length})</h3>
          <div className="panel-actions cms-list-filters">
            <div className="cms-search">
              <Search size={14} />
              <input
                placeholder="Search title or slug..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search pages"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="not-created">Not created</option>
            </select>

            {(query || statusFilter !== 'all') && (
              <button
                type="button"
                className="btn ghost small"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('all');
                }}
              >
                <X size={14} /> Clear
              </button>
            )}
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table cms-pages-table">
            <thead>
              <tr>
                <th>Page title</th>
                <th>Slug</th>
                <th>Status</th>
                <th>Existence</th>
                <th>Last updated</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td><div className="skeleton" style={{ width: 150, height: 16, borderRadius: 6 }} /></td>
                    <td><div className="skeleton" style={{ width: 110, height: 14, borderRadius: 6 }} /></td>
                    <td><div className="skeleton" style={{ width: 74, height: 22, borderRadius: 999 }} /></td>
                    <td><div className="skeleton" style={{ width: 84, height: 22, borderRadius: 999 }} /></td>
                    <td><div className="skeleton" style={{ width: 120, height: 14, borderRadius: 6 }} /></td>
                    <td><div className="skeleton" style={{ width: 140, height: 28, borderRadius: 8, marginLeft: 'auto' }} /></td>
                  </tr>
                ))
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted" style={{ textAlign: 'center', padding: '32px 12px' }}>
                    {rows.length && (query || statusFilter !== 'all')
                      ? 'No pages match your search or status filter.'
                      : 'No pages to show.'}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const editHref = `/admin/pages/${encodeURIComponent(row.slug)}`;
                  return (
                    <tr key={row.slug}>
                      <td data-label="Page title">
                        <div className="cms-page-cell">
                          <span className="cms-page-icon"><FileText size={16} /></span>
                          <div>
                            <div className="cms-page-name">{row.title}</div>
                            <small className="muted">{row.description}</small>
                          </div>
                        </div>
                      </td>
                      <td data-label="Slug">
                        <code className="cms-slug">{row.slug}</code>
                      </td>
                      <td data-label="Status">
                        {row.exists
                          ? <PageStatusBadge exists published={row.published} />
                          : <span className="muted">—</span>}
                      </td>
                      <td data-label="Existence">
                        {row.exists
                          ? <span className="badge cms-badge-created">Created</span>
                          : <PageStatusBadge exists={false} published={false} />}
                      </td>
                      <td data-label="Last updated" className="cms-date-cell">
                        {row.exists ? formatCmsDate(row.updatedAt) : '—'}
                      </td>
                      <td data-label="Actions">
                        <div className="row-actions cms-row-actions">
                          {!row.exists ? (
                            <Link href={editHref} className="btn primary small">
                              <FilePlus2 size={14} /> Create page
                            </Link>
                          ) : (
                            <>
                              <Link href={editHref} className="icon-btn cms-action" title="Edit page">
                                <Edit3 size={14} /> Edit
                              </Link>
                              <button
                                type="button"
                                className="icon-btn cms-action"
                                onClick={() => openView(row)}
                                title="View page"
                              >
                                <Eye size={14} /> View
                              </button>
                              {row.published ? (
                                <button
                                  type="button"
                                  className="icon-btn cms-action is-unpublish"
                                  onClick={() => setToggleTarget({ row, targetPublished: false })}
                                  title="Unpublish page"
                                >
                                  <EyeOff size={14} /> Unpublish
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="icon-btn cms-action is-publish"
                                  onClick={() => setToggleTarget({ row, targetPublished: true })}
                                  title="Publish page"
                                >
                                  <CheckCircle2 size={14} /> Publish
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PagePreviewModal
        open={viewOpen}
        loading={viewLoading}
        error={viewError}
        page={viewPage}
        onClose={() => setViewOpen(false)}
      />

      <PublishConfirmModal
        open={Boolean(toggleTarget)}
        title={toggleTarget?.row.title ?? ''}
        targetPublished={toggleTarget?.targetPublished ?? false}
        busy={toggling}
        onCancel={() => setToggleTarget(null)}
        onConfirm={confirmToggleStatus}
      />

      {toastNode}
    </>
  );
}

export default function AdminPagesListPage() {
  return (
    <AdminLayout>
      <PagesInner />
    </AdminLayout>
  );
}
