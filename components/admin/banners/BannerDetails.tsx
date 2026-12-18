'use client';

import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { adminBannerService } from '../../../services/admin/admin-banner.service';
import type { AdminBanner } from '../../../types/banner.types';

interface BannerDetailsProps {
  open: boolean;
  bannerId: string | null;
  token: string | null;
  onClose: () => void;
}

export default function BannerDetails({ open, bannerId, token, onClose }: BannerDetailsProps) {
  const [banner, setBanner] = useState<AdminBanner | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !bannerId) return;
    setLoading(true);
    setError('');
    setBanner(null);
    adminBannerService
      .get(bannerId, token)
      .then(setBanner)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Failed to load banner'))
      .finally(() => setLoading(false));
  }, [open, bannerId, token]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>Banner Details</h3>
          <button data-modal-close type="button" className="icon-btn" onClick={onClose} aria-label="Close" style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}>
            <X size={16} />
          </button>
        </div>

        {loading ? (
          <div className="muted" style={{ padding: 40, textAlign: 'center' }}>Loading...</div>
        ) : error ? (
          <div className="auth-error">{error}</div>
        ) : banner ? (
          <div style={{ display: 'grid', gap: 10, fontSize: 13 }}>
            {banner.imageUrl && (
              <img src={banner.imageUrl} alt={banner.title} style={{ width: '100%', maxHeight: 220, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--line)' }} />
            )}
            <div><b>Title:</b> {banner.title || '—'}</div>
            <div><b>Subtitle:</b> {banner.subtitle || '—'}</div>
            <div><b>Placement:</b> {banner.placement || '—'}</div>
            <div><b>Link Type:</b> {banner.linkType || '—'}</div>
            <div><b>Link Target:</b> {banner.linkTarget || '—'}</div>
            <div><b>Start:</b> {banner.startsAt ? new Date(banner.startsAt).toLocaleString() : '—'}</div>
            <div><b>End:</b> {banner.endsAt ? new Date(banner.endsAt).toLocaleString() : '—'}</div>
            <div><b>Sort Order:</b> {banner.sortOrder ?? 0}</div>
            <div><b>Active:</b> {banner.active ? 'Yes' : 'No'}</div>
            <div><b>Live:</b> {banner.live ? 'Yes' : 'No'}</div>
            <div><b>Image Asset ID:</b> {banner.imageAssetId || '—'}</div>
            <div><b>Created:</b> {banner.createdAt ? new Date(banner.createdAt).toLocaleString() : '—'}</div>
            <div><b>Updated:</b> {banner.updatedAt ? new Date(banner.updatedAt).toLocaleString() : '—'}</div>
          </div>
        ) : null}

        <div style={{ padding: '14px 0 0', borderTop: '1px solid var(--line)', marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
          <button data-modal-close type="button" className="btn ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
