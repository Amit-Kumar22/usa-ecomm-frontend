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

type StatusFilter = 'all' | 'published' | 'draft' | 'not-created';

interface MergedAdminPageRow extends AdminPageSummary {
  description: string;
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function PagesInner() {
  const { accessToken } = useAuth();
  const [rawPages, setRawPages] = useState<AdminPageSummary[]>([]);
  const [publishedAtMap, setPublishedAtMap] = useState<Record<string, string | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Preview modal state
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewPage, setPreviewPage] = useState<AdminPage | null>(null);

  // Publish / Unpublish confirmation state
  const [toggleTarget, setToggleTarget] = useState<{
    row: MergedAdminPageRow;
    targetPublished: boolean;
  } | null>(null);
  const [toggling, setToggling] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const loadPages = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError('');
    try {
      const list = await getAdminPages(accessToken);
      setRawPages(list);

      // Fetch publishedAt for existing published pages in parallel without failing the list
      const existing = list.filter((p) => p.exists);
      if (existing.length > 0) {
        const details = await Promise.allSettled(
          existing.map((p) => getAdminPageBySlug(p.slug, accessToken)),
        );
        const nextMap: Record<string, string | null> = {};
        details.forEach((res, i) => {
          if (res.status === 'fulfilled') {
            nextMap[existing[i].slug] = res.value.publishedAt ?? null;
          }
        });
        setPublishedAtMap(nextMap);
      } else {
        setPublishedAtMap({});
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load website pages');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    loadPages();
  }, [loadPages]);

  const mergedRows = useMemo<MergedAdminPageRow[]>(() => {
    const bySlug = new Map(rawPages.map((p) => [p.slug, p]));
    return SUPPORTED_PAGES.map((meta) => {
      const remote = bySlug.get(meta.slug);
      return {
        slug: meta.slug,
        title: remote?.title?.trim() || meta.defaultTitle,
        exists: remote?.exists ?? false,
        published: Boolean(remote?.exists && remote?.published),
        updatedAt: remote?.updatedAt ?? null,
        publishedAt: remote?.publishedAt ?? publishedAtMap[meta.slug] ?? null,
        description: meta.description,
      };
    });
  }, [rawPages, publishedAtMap]);

  const counts = useMemo(() => {
    return {
      total: mergedRows.length,
      published: mergedRows.filter((r) => r.exists && r.published).length,
      draft: mergedRows.filter((r) => r.exists && !r.published).length,
      notCreated: mergedRows.filter((r) => !r.exists).length,
    };
  }, [mergedRows]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mergedRows.filter((r) => {
      if (q && !`${r.title} ${r.slug} ${r.description}`.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter === 'published') return r.exists && r.published;
      if (statusFilter === 'draft') return r.exists && !r.published;
      if (statusFilter === 'not-created') return !r.exists;
      return true;
    });
  }, [mergedRows, query, statusFilter]);

  const openPreview = async (row: MergedAdminPageRow) => {
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewError('');
    setPreviewPage(null);
    try {
      const detail = await getAdminPageBySlug(row.slug, accessToken);
      setPreviewPage(detail);
    } catch (err: unknown) {
      setPreviewError(err instanceof Error ? err.message : 'Failed to load page preview');
    } finally {
      setPreviewLoading(false);
    }
  };

  const confirmToggleStatus = async () => {
    if (!toggleTarget || !accessToken) return;
    const { row, targetPublished } = toggleTarget;
    setToggling(true);
    setError('');

    try {
      const detail = await getAdminPageBySlug(row.slug, accessToken);
      if (targetPublished && !detail.body?.trim()) {
        setError(
          `Cannot publish "${detail.title}" without content. Please edit the page and add content first.`,
        );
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
        targetPublished
          ? `"${row.title}" is now published on the public website.`
          : `"${row.title}" has been unpublished and moved to Draft.`,
      );
      await loadPages();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : `Failed to ${targetPublished ? 'publish' : 'unpublish'} "${row.title}".`,
      );
      setToggleTarget(null);
    } finally {
      setToggling(false);
    }
  };

  return (
    <>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 18,
        }}
      >
        <div>
          <h1 className="page-title">Website Pages &amp; Policies</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            Create, edit, and publish About, Shipping, Refund, Privacy, and Terms pages shown in the storefront footer.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Supported Pages</div>
          <div className="kpi-value">{counts.total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Published</div>
          <div className="kpi-value green">{counts.published}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Draft</div>
          <div className="kpi-value saffron">{counts.draft}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Not Created</div>
          <div className="kpi-value" style={{ color: 'var(--muted)' }}>
            {counts.notCreated}
          </div>
        </div>
      </div>

      {error && (
        <div className="auth-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {toast && (
        <div className="auth-success" style={{ marginBottom: 16 }}>
          {toast}
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>Storefront Pages ({filteredRows.length})</h3>
          <div className="panel-actions" style={{ gap: 8 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, color: 'var(--muted)' }} />
              <input
                placeholder="Search title or slug..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ paddingLeft: 30, minWidth: 200 }}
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
              <option value="not-created">Not Created</option>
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
          <table className="data-table">
            <thead>
              <tr>
                <th>Page Title</th>
                <th>Slug</th>
                <th>Status</th>
                <th>Last Updated</th>
                <th>Published At</th>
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
                    <td><div className="skeleton" style={{ width: 120, height: 14, borderRadius: 6 }} /></td>
                    <td><div className="skeleton" style={{ width: 120, height: 14, borderRadius: 6 }} /></td>
                    <td><div className="skeleton" style={{ width: 140, height: 28, borderRadius: 8, marginLeft: 'auto' }} /></td>
                  </tr>
                ))
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted" style={{ textAlign: 'center', padding: '32px 12px' }}>
                    No pages match your search or status filter.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.slug}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 9,
                            background: 'var(--cream)',
                            color: 'var(--green-dark)',
                            display: 'grid',
                            placeItems: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <FileText size={16} />
                        </span>
                        <div>
                          <div style={{ fontWeight: 600, color: 'var(--ink)' }}>{row.title}</div>
                          <small className="muted">{row.description}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <code
                        style={{
                          fontSize: 12,
                          background: '#f4f1ea',
                          padding: '3px 8px',
                          borderRadius: 6,
                          color: 'var(--green-dark)',
                        }}
                      >
                        /pages/{row.slug}
                      </code>
                    </td>
                    <td>
                      <PageStatusBadge exists={row.exists} published={row.published} />
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                      {row.exists ? formatDate(row.updatedAt) : '—'}
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                      {row.exists && row.published ? formatDate(row.publishedAt) : '—'}
                    </td>
                    <td>
                      <div className="row-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        {!row.exists ? (
                          <Link
                            href={`/admin/pages/${encodeURIComponent(row.slug)}`}
                            className="btn primary small"
                          >
                            <FilePlus2 size={14} /> Create
                          </Link>
                        ) : (
                          <>
                            <Link
                              href={`/admin/pages/${encodeURIComponent(row.slug)}`}
                              className="icon-btn"
                              title="Edit page"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                            >
                              <Edit3 size={14} /> Edit
                            </Link>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => openPreview(row)}
                              title="Preview Markdown"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                            >
                              <Eye size={14} /> Preview
                            </button>
                            {row.published ? (
                              <button
                                type="button"
                                className="icon-btn"
                                style={{
                                  background: '#fdf0dc',
                                  color: '#9a6210',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                }}
                                onClick={() => setToggleTarget({ row, targetPublished: false })}
                                title="Unpublish page"
                              >
                                <EyeOff size={14} /> Unpublish
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="icon-btn"
                                style={{
                                  background: '#e8f5ee',
                                  color: 'var(--green-dark)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                }}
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
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PagePreviewModal
        open={previewOpen}
        loading={previewLoading}
        error={previewError}
        page={previewPage}
        onClose={() => setPreviewOpen(false)}
      />

      <PublishConfirmModal
        open={Boolean(toggleTarget)}
        title={toggleTarget?.row.title ?? ''}
        targetPublished={toggleTarget?.targetPublished ?? false}
        busy={toggling}
        onCancel={() => setToggleTarget(null)}
        onConfirm={confirmToggleStatus}
      />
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
