'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Save,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import type { ApiError } from '../../../lib/api';
import {
  getAdminPageBySlug,
  updateAdminPage,
} from '../../../services/admin/admin-page.service';
import { invalidatePublicPagesCache } from '../../../services/public/public-store.service';
import {
  getSupportedPageMeta,
  isSupportedPageSlug,
  type AdminPage,
} from '../../../types/page.types';
import PageStatusBadge from './PageStatusBadge';
import MarkdownEditor from './MarkdownEditor';
import PublishConfirmModal from './PublishConfirmModal';

interface PageEditorProps {
  slug: string;
}

interface EditorValues {
  title: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  published: boolean;
}

function formatTimestamp(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function PageEditor({ slug }: PageEditorProps) {
  const router = useRouter();
  const { accessToken } = useAuth();
  const supportedMeta = getSupportedPageMeta(slug);
  const validSlug = isSupportedPageSlug(slug);

  const [loading, setLoading] = useState(true);
  const [exists, setExists] = useState(false);
  const [pageMeta, setPageMeta] = useState<Pick<AdminPage, 'publishedAt' | 'updatedAt'>>({});
  const [values, setValues] = useState<EditorValues>({
    title: supportedMeta?.defaultTitle ?? '',
    body: '',
    seoTitle: '',
    seoDescription: '',
    published: false,
  });
  const [savedSnapshot, setSavedSnapshot] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    targetPublished: boolean;
  }>({ open: false, targetPublished: true });
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  };

  const serialize = (v: EditorValues) =>
    JSON.stringify({
      title: v.title,
      body: v.body,
      seoTitle: v.seoTitle,
      seoDescription: v.seoDescription,
      published: v.published,
    });

  const isDirty = useMemo(
    () => Boolean(savedSnapshot) && serialize(values) !== savedSnapshot,
    [values, savedSnapshot],
  );

  // Warn before browser tab reload/close when there are unsaved changes
  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const loadPage = useCallback(async () => {
    if (!accessToken || !validSlug) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await getAdminPageBySlug(slug, accessToken);
      const initial: EditorValues = {
        title: data.title ?? supportedMeta?.defaultTitle ?? '',
        body: data.body ?? '',
        seoTitle: data.seoTitle ?? '',
        seoDescription: data.seoDescription ?? '',
        published: Boolean(data.published),
      };
      setExists(true);
      setPageMeta({
        publishedAt: data.publishedAt ?? null,
        updatedAt: data.updatedAt ?? null,
      });
      setValues(initial);
      setSavedSnapshot(serialize(initial));
    } catch (err: unknown) {
      const apiErr = err as ApiError;
      if (apiErr?.status === 404) {
        // Supported slug has not been written yet (exists=false) -> initialize empty Create state
        const initial: EditorValues = {
          title: supportedMeta?.defaultTitle ?? '',
          body: '',
          seoTitle: '',
          seoDescription: '',
          published: false,
        };
        setExists(false);
        setPageMeta({});
        setValues(initial);
        setSavedSnapshot(serialize(initial));
      } else {
        setError(apiErr?.message || 'Failed to load page details');
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken, slug, validSlug, supportedMeta?.defaultTitle]);

  useEffect(() => {
    loadPage();
  }, [loadPage]);

  const validateBeforeSave = (targetPublished: boolean): string | null => {
    if (!values.title.trim()) {
      return 'Page Title is required.';
    }
    if (values.title.trim().length > 120) {
      return 'Page Title must be 120 characters or fewer.';
    }
    if (values.seoTitle.trim().length > 70) {
      return 'SEO Title must be 70 characters or fewer.';
    }
    if (values.seoDescription.trim().length > 170) {
      return 'SEO Description must be 170 characters or fewer.';
    }
    if (targetPublished && !values.body.trim()) {
      return 'Please add Markdown content before publishing this page.';
    }
    if (values.body.length > 200000) {
      return 'Page content exceeds the 200,000 character limit.';
    }
    return null;
  };

  const performSave = async (targetPublished: boolean) => {
    if (!accessToken || saving) return;

    const validationError = validateBeforeSave(targetPublished);
    if (validationError) {
      setError(validationError);
      setConfirmState({ open: false, targetPublished });
      return;
    }

    setSaving(true);
    setError('');
    try {
      const saved = await updateAdminPage(
        slug,
        {
          title: values.title.trim(),
          body: values.body,
          seoTitle: values.seoTitle.trim() || undefined,
          seoDescription: values.seoDescription.trim() || undefined,
          published: targetPublished,
        },
        accessToken,
      );

      invalidatePublicPagesCache();

      const nextValues: EditorValues = {
        title: saved.title ?? values.title.trim(),
        body: saved.body ?? values.body,
        seoTitle: saved.seoTitle ?? '',
        seoDescription: saved.seoDescription ?? '',
        published: Boolean(saved.published),
      };
      setExists(true);
      setPageMeta({
        publishedAt: saved.publishedAt ?? null,
        updatedAt: saved.updatedAt ?? null,
      });
      setValues(nextValues);
      setSavedSnapshot(serialize(nextValues));
      setConfirmState({ open: false, targetPublished });

      showToast(
        saved.published
          ? `"${nextValues.title}" saved and published to the storefront.`
          : `"${nextValues.title}" saved as Draft (not publicly visible).`,
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save page');
      setConfirmState({ open: false, targetPublished });
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (isDirty) {
      setLeaveConfirmOpen(true);
    } else {
      router.push('/admin/pages');
    }
  };

  if (!validSlug) {
    return (
      <div className="panel" style={{ maxWidth: 620 }}>
        <h2 style={{ marginTop: 0 }}>Unknown Page Slug</h2>
        <p className="muted">
          The slug <code>{slug}</code> is not one of the five supported website pages.
        </p>
        <Link href="/admin/pages" className="btn primary small">
          <ArrowLeft size={14} /> Back to Pages
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Top CMS Header */}
      <div className="cms-header">
        <div>
          <div className="cms-breadcrumb">
            <button type="button" className="cms-back-btn" onClick={handleBack}>
              <ArrowLeft size={15} /> Back to Pages
            </button>
            <span>·</span>
            <code>/pages/{slug}</code>
            <PageStatusBadge exists={exists} published={values.published} />
            {isDirty && (
              <span className="badge" style={{ background: '#fff3cd', color: '#856404' }}>
                Unsaved changes
              </span>
            )}
          </div>
          <h1 className="page-title" style={{ marginTop: 6 }}>
            {exists ? `Edit: ${values.title || supportedMeta?.defaultTitle}` : `Create: ${supportedMeta?.defaultTitle}`}
          </h1>
        </div>

        <div className="cms-header-actions">
          {values.published && exists && (
            <a
              href={`/pages/${encodeURIComponent(slug)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn ghost small"
            >
              View Live <ExternalLink size={14} />
            </a>
          )}

          {values.published ? (
            <>
              <button
                type="button"
                className="btn ghost small"
                disabled={saving || loading}
                onClick={() => setConfirmState({ open: true, targetPublished: false })}
              >
                <EyeOff size={14} /> Unpublish
              </button>
              <button
                type="button"
                className="btn primary small"
                disabled={saving || loading}
                onClick={() => performSave(true)}
              >
                <Save size={14} /> {saving ? 'Updating...' : 'Update Published Page'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn ghost small"
                disabled={saving || loading}
                onClick={() => performSave(false)}
              >
                <Save size={14} /> {saving ? 'Saving...' : 'Save Draft'}
              </button>
              <button
                type="button"
                className="btn primary small"
                disabled={saving || loading}
                onClick={() => {
                  const err = validateBeforeSave(true);
                  if (err) {
                    setError(err);
                    return;
                  }
                  setConfirmState({ open: true, targetPublished: true });
                }}
              >
                <CheckCircle2 size={14} /> {saving ? 'Publishing...' : 'Publish Page'}
              </button>
            </>
          )}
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

      {loading ? (
        <div className="cms-editor-grid">
          <div className="panel">
            <div className="skeleton" style={{ width: '45%', height: 20, marginBottom: 16, borderRadius: 6 }} />
            <div className="skeleton" style={{ width: '100%', height: 42, marginBottom: 18, borderRadius: 10 }} />
            <div className="skeleton" style={{ width: '100%', height: 360, borderRadius: 12 }} />
          </div>
          <div className="panel">
            <div className="skeleton" style={{ width: '60%', height: 20, marginBottom: 16, borderRadius: 6 }} />
            <div className="skeleton" style={{ width: '100%', height: 140, borderRadius: 10 }} />
          </div>
        </div>
      ) : (
        <div className="cms-editor-grid">
          {/* Main Content Area */}
          <div className="panel" style={{ marginBottom: 0 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 14, marginBottom: 16 }} className="cms-title-row">
              <label className="field">
                Page Title *
                <input
                  value={values.title}
                  maxLength={120}
                  disabled={saving}
                  onChange={(e) => setValues({ ...values, title: e.target.value })}
                  placeholder={supportedMeta?.defaultTitle}
                  required
                />
              </label>

              <label className="field">
                Fixed URL Slug
                <input
                  value={slug}
                  readOnly
                  disabled
                  title="Slug is predefined by the backend"
                  style={{ background: '#f6f4ef', fontFamily: 'monospace' }}
                />
              </label>
            </div>

            <div style={{ marginBottom: 6, fontSize: 13, fontWeight: 600 }}>
              Markdown Content
            </div>
            <MarkdownEditor
              value={values.body}
              disabled={saving}
              onChange={(body) => setValues({ ...values, body })}
            />
          </div>

          {/* Right Sidebar */}
          <aside className="cms-sidebar">
            <div className="panel" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>Page Information</h3>
              <div className="cms-meta-list">
                <div>
                  <small className="muted">Status</small>
                  <div style={{ marginTop: 4 }}>
                    <PageStatusBadge exists={exists} published={values.published} />
                  </div>
                </div>
                <div>
                  <small className="muted">Public Visibility</small>
                  <div style={{ marginTop: 4 }}>
                    <label
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 8,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: saving ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={values.published}
                        disabled={saving}
                        onChange={(e) => {
                          const wantPublish = e.target.checked;
                          if (wantPublish) {
                            const err = validateBeforeSave(true);
                            if (err) {
                              setError(err);
                              return;
                            }
                          }
                          setConfirmState({ open: true, targetPublished: wantPublish });
                        }}
                      />
                      {values.published ? 'Published (Live)' : 'Draft (Hidden)'}
                    </label>
                  </div>
                </div>
                <div>
                  <small className="muted">Last Updated</small>
                  <div className="cms-meta-date">
                    <Calendar size={13} /> {formatTimestamp(pageMeta.updatedAt)}
                  </div>
                </div>
                <div>
                  <small className="muted">Published At</small>
                  <div className="cms-meta-date">
                    <Calendar size={13} /> {formatTimestamp(pageMeta.publishedAt)}
                  </div>
                </div>
              </div>
            </div>

            <div className="panel" style={{ marginBottom: 0 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>SEO Settings</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <label className="field">
                  <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>SEO Title</span>
                    <small className="muted" style={{ fontWeight: 400 }}>
                      {values.seoTitle.length}/70
                    </small>
                  </span>
                  <input
                    value={values.seoTitle}
                    maxLength={70}
                    disabled={saving}
                    onChange={(e) => setValues({ ...values, seoTitle: e.target.value })}
                    placeholder={`${values.title || supportedMeta?.defaultTitle} | Bihar Basket`}
                  />
                </label>

                <label className="field">
                  <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>SEO Description</span>
                    <small className="muted" style={{ fontWeight: 400 }}>
                      {values.seoDescription.length}/170
                    </small>
                  </span>
                  <textarea
                    rows={4}
                    value={values.seoDescription}
                    maxLength={170}
                    disabled={saving}
                    onChange={(e) =>
                      setValues({ ...values, seoDescription: e.target.value })
                    }
                    placeholder="Concise summary for search engines..."
                  />
                </label>
              </div>
            </div>
          </aside>
        </div>
      )}

      <PublishConfirmModal
        open={confirmState.open}
        title={values.title || supportedMeta?.defaultTitle || slug}
        targetPublished={confirmState.targetPublished}
        busy={saving}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
        onConfirm={() => performSave(confirmState.targetPublished)}
      />

      {leaveConfirmOpen && (
        <div className="modal-backdrop" onClick={() => setLeaveConfirmOpen(false)}>
          <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
            <h3>Discard unsaved changes?</h3>
            <p className="muted">
              You have unsaved edits on <strong>“{values.title || slug}”</strong>. Leave without saving?
            </p>
            <div className="btn-row">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setLeaveConfirmOpen(false)}
              >
                Stay in Editor
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#b42318', color: '#fff' }}
                onClick={() => router.push('/admin/pages')}
              >
                Discard &amp; Leave
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
