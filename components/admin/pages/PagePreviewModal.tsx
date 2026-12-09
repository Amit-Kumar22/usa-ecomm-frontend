'use client';

import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import MarkdownRenderer from '../../common/MarkdownRenderer';
import PageStatusBadge from './PageStatusBadge';
import type { AdminPage } from '../../../types/page.types';

interface PagePreviewModalProps {
  open: boolean;
  loading: boolean;
  error?: string;
  page: AdminPage | null;
  onClose: () => void;
}

export default function PagePreviewModal({
  open,
  loading,
  error,
  page,
  onClose,
}: PagePreviewModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        style={{
          maxWidth: 820,
          width: '100%',
          padding: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid var(--line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background: '#fff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>{page?.title || 'Page Preview'}</h3>
            {page && <PageStatusBadge exists={true} published={page.published} />}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {page?.published && (
              <a
                href={`/pages/${encodeURIComponent(page.slug)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn ghost small"
              >
                Open Live <ExternalLink size={13} />
              </a>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close preview"
              style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div style={{ padding: 24, overflowY: 'auto', maxHeight: '78vh', background: '#fdfbf6' }}>
          {loading ? (
            <div className="muted" style={{ padding: 36, textAlign: 'center' }}>
              Loading page preview...
            </div>
          ) : error ? (
            <div className="auth-error">{error}</div>
          ) : page ? (
            <div
              style={{
                background: '#fff',
                border: '1px solid var(--line)',
                borderRadius: 14,
                padding: 24,
              }}
            >
              {page.body?.trim() ? (
                <MarkdownRenderer content={page.body} />
              ) : (
                <p className="muted" style={{ margin: 0 }}>
                  This page currently has no Markdown body content.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
