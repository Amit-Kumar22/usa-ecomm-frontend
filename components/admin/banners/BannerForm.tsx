'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { adminBannerService } from '../../../services/admin/admin-banner.service';
import { adminMediaService } from '../../../services/admin/admin-media.service';
import type { AdminBanner, BannerRequest } from '../../../types/banner.types';
import MediaUploader from '../media/MediaUploader';

interface BannerFormProps {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  bannerId?: string | null;
  token: string | null;
  onClose: () => void;
  /** `message` is passed only when a new item was created. */
  onSaved: (message?: string) => void;
}

const PLACEMENTS = ['HOME_HERO', 'HOME_STRIP'] as const;
const LINK_TYPES = ['NONE', 'PRODUCT', 'CATEGORY', 'COLLECTION', 'URL'] as const;

function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toIso(val: string): string | null {
  if (!val.trim()) return null;
  const d = new Date(val);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

export default function BannerForm({
  open,
  mode: initialMode,
  bannerId,
  token,
  onClose,
  onSaved,
}: BannerFormProps) {
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode);
  const [banner, setBanner] = useState<AdminBanner | null>(null);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [placement, setPlacement] = useState<string>('HOME_HERO');
  const [linkType, setLinkType] = useState<string>('NONE');
  const [linkTarget, setLinkTarget] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [active, setActive] = useState(true);

  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadBanner = async (id: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await adminBannerService.get(id, token);
      setBanner(data);
      setTitle(data.title ?? '');
      setSubtitle(data.subtitle ?? '');
      setPlacement(data.placement ?? 'HOME_HERO');
      setLinkType(data.linkType ?? 'NONE');
      setLinkTarget(data.linkTarget ?? '');
      setStartsAt(toLocalInput(data.startsAt));
      setEndsAt(toLocalInput(data.endsAt));
      setSortOrder(data.sortOrder === null || data.sortOrder === undefined ? '0' : String(data.sortOrder));
      setActive(data.active ?? true);
      setImageAssetId(data.imageAssetId ?? null);
      setImagePreview(data.imageUrl ?? '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load banner details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setSuccess('');
    setBanner(null);
    setUploading(false);

    if (initialMode === 'create') {
      setTitle('');
      setSubtitle('');
      setPlacement('HOME_HERO');
      setLinkType('NONE');
      setLinkTarget('');
      setStartsAt('');
      setEndsAt('');
      setSortOrder('0');
      setActive(true);
      setImageAssetId(null);
      setImagePreview('');
    } else if (bannerId) {
      loadBanner(bannerId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, bannerId]);

  if (!open) return null;

  const isReadOnly = mode === 'view';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || savingRef.current) return;
    if (!title.trim()) {
      setError('Banner title is required.');
      return;
    }
    if (!imageAssetId) {
      setError('Please upload a banner image and wait until it is READY.');
      return;
    }

    const startIso = toIso(startsAt);
    const endIso = toIso(endsAt);
    if (startsAt && !startIso) {
      setError('Invalid start date/time.');
      return;
    }
    if (endsAt && !endIso) {
      setError('Invalid end date/time.');
      return;
    }
    if (startIso && endIso && new Date(endIso) <= new Date(startIso)) {
      setError('End date must be later than start date.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');
    setSuccess('');

    const payload: BannerRequest = {
      active,
      endsAt: endIso,
      imageAssetId,
      linkTarget: linkType === 'NONE' ? null : linkTarget.trim() || null,
      linkType: linkType as BannerRequest['linkType'],
      placement: placement as BannerRequest['placement'],
      sortOrder: sortOrder === '' ? 0 : Number(sortOrder),
      startsAt: startIso,
      subtitle: subtitle.trim(),
      title: title.trim(),
    };

    try {
      let saved: AdminBanner;
      if (banner?.publicId) {
        saved = await adminBannerService.update(banner.publicId, payload, token);
        setSuccess('Banner updated successfully.');
      } else {
        await adminBannerService.create(payload, token);
        onSaved('Banner created successfully.');
        onClose();
        return;
      }
      setBanner(saved);
      setTitle(saved.title ?? title);
      setSubtitle(saved.subtitle ?? subtitle);
      setPlacement(saved.placement ?? placement);
      setLinkType(saved.linkType ?? linkType);
      setLinkTarget(saved.linkTarget ?? linkTarget);
      setStartsAt(toLocalInput(saved.startsAt));
      setEndsAt(toLocalInput(saved.endsAt));
      setSortOrder(saved.sortOrder === null || saved.sortOrder === undefined ? sortOrder : String(saved.sortOrder));
      setActive(saved.active ?? active);
      setImageAssetId(saved.imageAssetId ?? imageAssetId);
      setImagePreview(saved.imageUrl ?? imagePreview);
      onSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save banner');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !saving && !uploading && onClose()}>
      <div className="modal" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>
            {mode === 'create' ? 'Add Banner' : mode === 'view' ? banner?.title || 'Banner Details' : `Edit: ${banner?.title || 'Banner'}`}
          </h3>
          <button data-modal-close type="button" className="icon-btn" onClick={onClose} disabled={saving} aria-label="Close" style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}>
            <X size={16} />
          </button>
        </div>

        {mode === 'view' && banner && (
          <div style={{ marginBottom: 12 }}>
            <button type="button" className="btn ghost small" onClick={() => setMode('edit')}>
              Edit
            </button>
          </div>
        )}

        {loading ? (
          <div className="muted" style={{ padding: 40, textAlign: 'center' }}>Loading banner details...</div>
        ) : (
          <>
            {error && <div className="auth-error" style={{ marginBottom: 14 }}>{error}</div>}
            {success && <div className="auth-success" style={{ marginBottom: 14 }}>{success}</div>}

            <form id="banner-crud-form" onSubmit={handleSave}>
              <div className="modal-grid">
                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Banner Title *
                  <input value={title} disabled={isReadOnly} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chhath Puja specials" required />
                </label>

                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Banner Subtitle
                  <input value={subtitle} disabled={isReadOnly} onChange={(e) => setSubtitle(e.target.value)} placeholder="Chhath Puja special offers" />
                </label>

                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  Banner Image
                  {isReadOnly ? (
                    imagePreview ? <img src={imagePreview} alt={title} style={{ width: '100%', maxHeight: 200, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--line)' }} /> : <span className="muted">No image</span>
                  ) : (
                    <MediaUploader
                      token={token}
                      value={imageAssetId}
                      onChange={(id) => {
                        setImageAssetId(id);
                        if (!id) setImagePreview('');
                      }}
                      disabled={isReadOnly}
                      maxSizeMB={5}
                    />
                  )}
                </div>

                <label className="field">
                  Placement
                  <select value={placement} disabled={isReadOnly} onChange={(e) => setPlacement(e.target.value)}>
                    {PLACEMENTS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>

                <label className="field">
                  Link Type
                  <select value={linkType} disabled={isReadOnly} onChange={(e) => setLinkType(e.target.value)}>
                    {LINK_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </label>

                {linkType !== 'NONE' && (
                  <label className="field" style={{ gridColumn: '1 / -1' }}>
                    Link Target
                    <input value={linkTarget} disabled={isReadOnly} onChange={(e) => setLinkTarget(e.target.value)} placeholder="collection slug / id / url" />
                  </label>
                )}

                <label className="field">
                  Start Date & Time
                  <input type="datetime-local" value={startsAt} disabled={isReadOnly} onChange={(e) => setStartsAt(e.target.value)} />
                </label>

                <label className="field">
                  End Date & Time
                  <input type="datetime-local" value={endsAt} disabled={isReadOnly} onChange={(e) => setEndsAt(e.target.value)} />
                </label>

                <label className="field">
                  Sort Order
                  <input type="number" min="0" value={sortOrder} disabled={isReadOnly} onChange={(e) => setSortOrder(e.target.value)} />
                </label>

                <label className="field">
                  Status
                  <select value={active ? 'true' : 'false'} disabled={isReadOnly} onChange={(e) => setActive(e.target.value === 'true')}>
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </label>
              </div>
            </form>

            {isReadOnly && imageAssetId && (
              <div style={{ marginTop: 12, fontSize: 12, color: 'var(--muted)' }}>
                <b>Image Asset ID:</b> {imageAssetId}
              </div>
            )}
          </>
        )}

        <div style={{ padding: '14px 0 0', borderTop: '1px solid var(--line)', marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving || uploading}>
            {isReadOnly ? 'Close' : 'Cancel'}
          </button>
          {!isReadOnly && (
            <button type="submit" form="banner-crud-form" className="btn primary" disabled={saving || loading || uploading}>
              {saving ? 'Saving...' : banner?.publicId ? 'Save Changes' : 'Create Banner'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
