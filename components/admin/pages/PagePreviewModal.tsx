'use client';

import React from 'react';
import { Calendar, ExternalLink, X } from 'lucide-react';
import MarkdownRenderer from '../../common/MarkdownRenderer';
import PageStatusBadge from './PageStatusBadge';
import { formatCmsDate, normalizePageBody } from './cmsShared';
import type { AdminPage } from '../../../types/page.types';

interface PagePreviewModalProps {
  open: boolean;
  loading: boolean;
  error?: string;
  page: AdminPage | null;
  onClose: () => void;
}

/** Read-only view of a page: metadata, SEO and the body rendered like the public page. */
export default function PagePreviewModal({
  open,
  loading,
  error,
  page,
  onClose,
}: PagePreviewModalProps) {
  if (!open) return null;

  const body = normalizePageBody(page?.body);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal cms-view-modal"
        role="dialog"
        aria-modal="true"
        aria-label={page?.title ? `View ${page.title}` : 'View page'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cms-view-head">
          <div className="cms-view-title">
            <h3>{page?.title || 'View page'}</h3>
            {page && <PageStatusBadge exists published={page.published} />}
          </div>
          <div className="cms-view-head-actions">
            {page?.published && (
              <a
                href={`/pages/${encodeURIComponent(page.slug)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn ghost small"
              >
                Open live <ExternalLink size={13} />
              </a>
            )}
            <button
              data-modal-close
              type="button"
              className="icon-btn cms-view-close"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="cms-view-body">
          {loading ? (
            <div className="muted" style={{ padding: 36, textAlign: 'center' }}>
              Loading page…
            </div>
          ) : error ? (
            <div className="auth-error">{error}</div>
          ) : page ? (
            <>
              <dl className="cms-view-meta">
                <div>
                  <dt>Slug</dt>
                  <dd><code className="cms-slug">{page.slug}</code></dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{page.published ? 'Published' : 'Unpublished (not public)'}</dd>
                </div>
                <div>
                  <dt>Last updated</dt>
                  <dd><Calendar size={12} /> {formatCmsDate(page.updatedAt)}</dd>
                </div>
                {page.publishedAt && (
                  <div>
                    <dt>Published at</dt>
                    <dd><Calendar size={12} /> {formatCmsDate(page.publishedAt)}</dd>
                  </div>
                )}
                <div className="is-wide">
                  <dt>SEO title</dt>
                  <dd>
                    {page.seoTitle?.trim() || (
                      <span className="muted">Not set. The page title is used.</span>
                    )}
                  </dd>
                </div>
                <div className="is-wide">
                  <dt>SEO description</dt>
                  <dd>
                    {page.seoDescription?.trim() || <span className="muted">Not set</span>}
                  </dd>
                </div>
              </dl>

              <div className="cms-view-canvas">
                <article className="policy-article">
                  <header className="policy-header">
                    <h1>{page.title}</h1>
                    {(page.updatedAt || page.publishedAt) && (
                      <div className="policy-meta">
                        <span>
                          Last updated{' '}
                          {new Date(page.updatedAt || page.publishedAt || '').toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    )}
                  </header>
                  {body.trim() ? (
                    <MarkdownRenderer content={body} />
                  ) : (
                    <p className="muted" style={{ margin: 0 }}>
                      This page has no content yet.
                    </p>
                  )}
                </article>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
