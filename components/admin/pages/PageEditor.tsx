'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  RefreshCw,
  Save,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import {
  getAdminPageBySlug,
  updateAdminPage,
} from '../../../services/admin/admin-page.service';
import { invalidatePublicPagesCache } from '../../../services/public/public-store.service';
import {
  SUPPORTED_PAGES,
  getSupportedPageMeta,
  isSupportedPageSlug,
  type AdminPage,
} from '../../../types/page.types';
import PageStatusBadge from './PageStatusBadge';
import { useAdminBackOverride } from '../AdminBackButton';
import MarkdownEditor from './MarkdownEditor';
import PublishConfirmModal from './PublishConfirmModal';
import {
  CmsAccessBlocked,
  formatCmsDate,
  getApiMessage,
  getApiStatus,
  useCmsToast,
} from './cmsShared';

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
  // Blocks a second PUT from a fast double click before `saving` re-renders.
  const savingRef = useRef(false);
  const [error, setError] = useState('');
  // A load failure (other than "not created yet") must block saving, or a
  // PUT with the empty form would overwrite the real page.
  const [loadFailed, setLoadFailed] = useState(false);
  const [blockedStatus, setBlockedStatus] = useState<401 | 403 | null>(null);
  const { showToast, toastNode } = useCmsToast();
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    targetPublished: boolean;
  }>({ open: false, targetPublished: true });
  // Where to go once the admin confirms discarding unsaved changes.
  const [pendingHref, setPendingHref] = useState<string | null>(null);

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

  // Catch in-app link clicks (sidebar, header, breadcrumbs) while there are
  // unsaved changes. Capture phase runs before Next's <Link> handler.
  useEffect(() => {
    if (!isDirty) return;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingHref(`${url.pathname}${url.search}${url.hash}`);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [isDirty]);

  const loadPage = useCallback(async () => {
    if (!accessToken || !validSlug) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    setLoadFailed(false);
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
      const status = getApiStatus(err);
      if (status === 401 || status === 403) {
        setBlockedStatus(status);
      } else if (status === 404) {
        // Supported slug has not been written yet (exists=false) -> empty Create state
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
        setLoadFailed(true);
        setError(getApiMessage(err, 'Failed to load page details.'));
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
    if (!accessToken || savingRef.current || loading || loadFailed) return;

    const validationError = validateBeforeSave(targetPublished);
    if (validationError) {
      showToast('error', validationError);
      setConfirmState({ open: false, targetPublished });
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const saved = await updateAdminPage(
        slug,
        {
          title: values.title.trim(),
          body: values.body,
          // Send empty strings (not undefined) so clearing a field is saved.
          seoTitle: values.seoTitle.trim(),
          seoDescription: values.seoDescription.trim(),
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
        'success',
        saved.published
          ? `"${nextValues.title}" saved and published on the website.`
          : `"${nextValues.title}" saved as unpublished (not publicly visible).`,
      );
    } catch (err: unknown) {
      setConfirmState({ open: false, targetPublished });
      const status = getApiStatus(err);
      if (status === 401 || status === 403) {
        setBlockedStatus(status);
        return;
      }
      if (status === 404) {
        // PUT 404 = "Unknown slug": the server does not offer this page yet.
        showToast('error', `The server does not offer the "${slug}" page yet, so it could not be saved. Your changes are still here.`);
        return;
      }
      showToast('error', getApiMessage(err, 'Failed to save the page. Your changes are still here; try again.'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const handleBack = () => {
    if (isDirty) {
      setPendingHref('/admin/pages');
    } else {
      router.push('/admin/pages');
    }
  };

  // The common header back icon runs this, so unsaved changes still ask first.
  useAdminBackOverride(handleBack);

  if (blockedStatus) {
    return <CmsAccessBlocked status={blockedStatus} />;
  }

  if (!validSlug) {
    return (
      <div className="panel" style={{ maxWidth: 620 }}>
        <h2 style={{ marginTop: 0 }}>Unknown Page Slug</h2>
        <p className="muted">
          The slug <code>{slug}</code> is not one of the {SUPPORTED_PAGES.length} supported website pages.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Top CMS Header */}
      <div className="cms-header">
        <div>
          <div className="cms-breadcrumb">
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
                disabled={saving || loading || loadFailed}
                onClick={() => setConfirmState({ open: true, targetPublished: false })}
              >
                <EyeOff size={14} /> Unpublish
              </button>
              <button
                type="button"
                className="btn primary small"
                disabled={saving || loading || loadFailed}
                onClick={() => performSave(true)}
              >
                <Save size={14} /> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn ghost small"
                disabled={saving || loading || loadFailed}
                onClick={() => performSave(false)}
              >
                <Save size={14} /> {saving ? 'Saving...' : 'Save Unpublished'}
              </button>
              <button
                type="button"
                className="btn primary small"
                disabled={saving || loading || loadFailed}
                onClick={() => {
                  const err = validateBeforeSave(true);
                  if (err) {
                    showToast('error', err);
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
        <div className="auth-error cms-inline-error">
          <span>
            {error}
            {loadFailed && ' Saving is disabled until the page loads, so existing content is not overwritten.'}
          </span>
          {loadFailed && (
            <button type="button" className="btn ghost small" onClick={loadPage}>
              <RefreshCw size={13} /> Try again
            </button>
          )}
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
                  disabled={saving || loadFailed}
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
              disabled={saving || loadFailed}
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
                        disabled={saving || loadFailed}
                        onChange={(e) => {
                          const wantPublish = e.target.checked;
                          if (wantPublish) {
                            const err = validateBeforeSave(true);
                            if (err) {
                              showToast('error', err);
                              return;
                            }
                          }
                          setConfirmState({ open: true, targetPublished: wantPublish });
                        }}
                      />
                      {values.published ? 'Published (Live)' : 'Unpublished (Hidden)'}
                    </label>
                  </div>
                </div>
                <div>
                  <small className="muted">Last Updated</small>
                  <div className="cms-meta-date">
                    <Calendar size={13} /> {formatCmsDate(pageMeta.updatedAt)}
                  </div>
                </div>
                <div>
                  <small className="muted">Published At</small>
                  <div className="cms-meta-date">
                    <Calendar size={13} /> {formatCmsDate(pageMeta.publishedAt)}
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
                    disabled={saving || loadFailed}
                    onChange={(e) => setValues({ ...values, seoTitle: e.target.value })}
                    placeholder={`${values.title || supportedMeta?.defaultTitle} | SanskarVirasat`}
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
                    disabled={saving || loadFailed}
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

      {toastNode}

      {pendingHref && (
        <div className="modal-backdrop" onClick={() => setPendingHref(null)}>
          <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
            <h3>Discard unsaved changes?</h3>
            <p className="muted">
              You have unsaved edits on <strong>“{values.title || slug}”</strong>. Leave without saving?
            </p>
            <div className="btn-row">
              <button data-modal-close
                type="button"
                className="btn ghost"
                onClick={() => setPendingHref(null)}
              >
                Stay in Editor
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#b42318', color: '#fff' }}
                onClick={() => {
                  const href = pendingHref;
                  // Reset the snapshot first so the link guard lets this navigation through.
                  setSavedSnapshot(serialize(values));
                  setPendingHref(null);
                  router.push(href);
                }}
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
