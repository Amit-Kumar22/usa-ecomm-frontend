'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { adminMediaService } from '../../../services/admin/admin-media.service';
import { adminImageService } from '../../../services/admin/admin-image.service';
import { toAdminError, type AdminErrorInfo } from '../../../lib/admin-api-errors';
import type { AdminImageResponse } from '../../../types/product.types';
import type { AdminVariant } from '../../../types/variant.types';
import AdminErrorAlert from './AdminErrorAlert';

interface ProductImagesProps {
  productId: string;
  productName: string;
  productStatus?: string;
  images: AdminImageResponse[];
  variants: AdminVariant[];
  token: string | null;
  readOnly?: boolean;
  onUpdated: () => Promise<void> | void;
  onNotify?: (message: string) => void;
}

// The media API accepts these types (PresignedUploadRequest.contentType pattern).
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function ProductImages({
  productId,
  productName,
  productStatus,
  images,
  variants,
  token,
  readOnly = false,
  onUpdated,
  onNotify,
}: ProductImagesProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [altText, setAltText] = useState('');
  const [variantId, setVariantId] = useState('');
  const [uploadStep, setUploadStep] = useState('');
  const [error, setError] = useState<AdminErrorInfo | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [editing, setEditing] = useState<AdminImageResponse | null>(null);
  const [editAltText, setEditAltText] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('0');
  const [editVariantId, setEditVariantId] = useState('');
  const [editError, setEditError] = useState<AdminErrorInfo | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<AdminImageResponse | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reordering, setReordering] = useState(false);
  const busyRef = useRef(false);

  const sorted = [...images].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const uploading = Boolean(uploadStep);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const resetSelection = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setAltText('');
    setVariantId('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setError(null);
    if (!file) {
      resetSelection();
      return;
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError({ message: 'Only JPEG, PNG or WebP images can be uploaded.', details: [] });
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    if (!altText) setAltText(productName);
  };

  const handleUploadAndAttach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return;
    if (!selectedFile) {
      setError({ message: 'Choose an image file first.', details: [] });
      return;
    }
    if (!altText.trim()) {
      setError({ message: 'Alt text is required.', details: [] });
      return;
    }
    busyRef.current = true;
    setError(null);
    try {
      // 1. Upload the file to the media API (POST /api/v1/admin/media).
      setUploadStep('Uploading...');
      const media = await adminMediaService.upload(selectedFile, token);
      if (!media?.publicId) throw new Error('The media upload did not return an asset ID.');

      // 2. Make sure the asset is READY (POST /api/v1/admin/media/{assetId}/complete).
      let assetId = media.publicId;
      if (media.status !== 'READY') {
        setUploadStep('Processing...');
        const completed = await adminMediaService.complete(media.publicId, token);
        if (completed?.status && completed.status !== 'READY') {
          throw new Error('The uploaded image is still being processed. Try attaching it again in a moment.');
        }
        assetId = completed?.publicId || assetId;
      }

      // 3. Attach the READY asset to the product (POST /products/{productId}/images).
      setUploadStep('Attaching...');
      const nextOrder = sorted.length ? Math.max(...sorted.map((i) => i.sortOrder ?? 0)) + 1 : 0;
      await adminImageService.attach(
        productId,
        {
          mediaAssetId: assetId,
          altText: altText.trim(),
          sortOrder: nextOrder,
          ...(variantId ? { variantId } : {}),
        },
        token,
      );

      resetSelection();
      onNotify?.('Image uploaded and attached.');
      await onUpdated();
    } catch (err: unknown) {
      setError(toAdminError(err, 'Failed to upload image.', 'Product'));
    } finally {
      busyRef.current = false;
      setUploadStep('');
    }
  };

  const openEdit = (img: AdminImageResponse) => {
    setEditing(img);
    setEditAltText(img.altText ?? '');
    setEditSortOrder(String(img.sortOrder ?? 0));
    setEditVariantId(img.variantId ?? '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || busyRef.current) return;
    if (!editAltText.trim()) {
      setEditError({ message: 'Alt text is required.', details: [] });
      return;
    }
    busyRef.current = true;
    setSavingEdit(true);
    setEditError(null);
    try {
      await adminImageService.update(
        editing.publicId,
        {
          altText: editAltText.trim(),
          sortOrder: Number(editSortOrder) || 0,
          variantId: editVariantId || null,
        },
        token,
      );
      setEditing(null);
      onNotify?.('Image details saved.');
      await onUpdated();
    } catch (err: unknown) {
      setEditError(toAdminError(err, 'Failed to update image.', 'Image'));
    } finally {
      busyRef.current = false;
      setSavingEdit(false);
    }
  };

  /** Moves an image one place and renumbers sort orders 0..n-1, saving only the ones that changed. */
  const move = async (index: number, delta: -1 | 1) => {
    if (busyRef.current) return;
    const target = index + delta;
    if (target < 0 || target >= sorted.length) return;
    const reordered = [...sorted];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    busyRef.current = true;
    setReordering(true);
    setError(null);
    try {
      for (let i = 0; i < reordered.length; i += 1) {
        const img = reordered[i];
        if ((img.sortOrder ?? 0) === i) continue;
        await adminImageService.update(
          img.publicId,
          { altText: img.altText || productName, sortOrder: i, variantId: img.variantId ?? null },
          token,
        );
      }
      await onUpdated();
    } catch (err: unknown) {
      setError(toAdminError(err, 'Failed to reorder images.', 'Image'));
      await onUpdated();
    } finally {
      busyRef.current = false;
      setReordering(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete || busyRef.current) return;
    busyRef.current = true;
    setDeleting(true);
    setError(null);
    try {
      await adminImageService.remove(confirmDelete.publicId, token);
      setConfirmDelete(null);
      onNotify?.('Image removed.');
      await onUpdated();
    } catch (err: unknown) {
      setError(toAdminError(err, 'Failed to remove image.', 'Image'));
      setConfirmDelete(null);
    } finally {
      busyRef.current = false;
      setDeleting(false);
    }
  };

  const variantLabel = (id?: string | null) => {
    if (!id) return 'All variants';
    const v = variants.find((x) => x.publicId === id);
    return v ? v.name || v.size || v.sku : 'Unknown variant';
  };

  const removingLastImageOfActive = productStatus === 'ACTIVE' && images.length === 1;

  return (
    <div className="product-images">
      <div style={{ marginBottom: 12 }}>
        <h4 style={{ margin: 0 }}>Product images ({images.length})</h4>
        <small className="muted">
          The first image is the primary photo. At least one image is required to publish.
        </small>
      </div>

      <AdminErrorAlert error={error} />

      {!readOnly && (
        <form className="product-image-upload" onSubmit={handleUploadAndAttach}>
          <label className={`product-image-drop${previewUrl ? ' has-preview' : ''}`}>
            {previewUrl ? (
              <img src={previewUrl} alt="Selected image preview" />
            ) : (
              <span><ImagePlus size={22} /> Choose image</span>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_TYPES.join(',')}
              onChange={handleFileChange}
              disabled={uploading}
              aria-label="Choose image file (JPEG, PNG or WebP)"
            />
          </label>
          <div className="product-image-upload-fields">
            {selectedFile && (
              <small className="muted">
                {selectedFile.name} · {Math.max(1, Math.round(selectedFile.size / 1024))} KB
              </small>
            )}
            <label className="field">
              Alt text *
              <input
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="e.g. Gaya Thekua, 500 g pack"
                maxLength={255}
                required
              />
            </label>
            <label className="field">
              Variant (optional)
              <select value={variantId} onChange={(e) => setVariantId(e.target.value)}>
                <option value="">All variants (general image)</option>
                {variants.map((v) => (
                  <option key={v.publicId} value={v.publicId}>
                    {v.name || v.size} ({v.sku})
                  </option>
                ))}
              </select>
            </label>
            <div className="product-image-upload-actions">
              {selectedFile && !uploading && (
                <button type="button" className="btn ghost small" onClick={resetSelection}>
                  Clear
                </button>
              )}
              <button type="submit" className="btn primary small" disabled={uploading || !selectedFile}>
                {uploading ? <><Loader2 size={14} className="spin" /> {uploadStep}</> : <><Upload size={14} /> Upload &amp; attach</>}
              </button>
            </div>
          </div>
        </form>
      )}

      {sorted.length === 0 ? (
        <div className="empty-state" style={{ padding: 24, border: '1px solid var(--line)', borderRadius: 12 }}>
          <ImagePlus size={28} style={{ margin: '0 auto 8px', color: 'var(--muted)' }} />
          <div>No images attached yet.</div>
        </div>
      ) : (
        <div className="product-image-grid">
          {sorted.map((img, index) => (
            <div key={img.publicId} className="product-image-card">
              <div className="product-image-thumb">
                <img src={img.url} alt={img.altText} loading="lazy" />
                {index === 0 && <span className="badge green product-image-primary">Primary</span>}
              </div>
              <div className="product-image-meta">
                <div className="product-image-alt" title={img.altText}>{img.altText || 'No alt text'}</div>
                <div className="muted">#{index + 1} · {variantLabel(img.variantId)}</div>
                {!readOnly && (
                  <div className="row-actions">
                    <button type="button" className="icon-btn" onClick={() => move(index, -1)} disabled={index === 0 || reordering} title="Move earlier" aria-label="Move image earlier">
                      <ArrowUp size={13} />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => move(index, 1)} disabled={index === sorted.length - 1 || reordering} title="Move later" aria-label="Move image later">
                      <ArrowDown size={13} />
                    </button>
                    <button type="button" className="icon-btn" onClick={() => openEdit(img)} title="Edit image details" aria-label="Edit image details" disabled={reordering}>
                      <Edit3 size={13} />
                    </button>
                    <button type="button" className="icon-btn danger" onClick={() => setConfirmDelete(img)} title="Remove image" aria-label="Remove image" disabled={reordering}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="modal-backdrop" style={{ zIndex: 110 }} onClick={() => !savingEdit && setEditing(null)}>
          <form className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveEdit}>
            <h3>Image details</h3>
            <AdminErrorAlert error={editError} />
            <img src={editing.url} alt={editing.altText} className="product-image-edit-preview" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="field">
                Alt text *
                <input value={editAltText} onChange={(e) => setEditAltText(e.target.value)} maxLength={255} required />
              </label>
              <div className="modal-grid">
                <label className="field">
                  Sort order
                  <input type="number" step="1" value={editSortOrder} onChange={(e) => setEditSortOrder(e.target.value)} />
                </label>
                <label className="field">
                  Variant
                  <select value={editVariantId} onChange={(e) => setEditVariantId(e.target.value)}>
                    <option value="">All variants</option>
                    {variants.map((v) => (
                      <option key={v.publicId} value={v.publicId}>
                        {v.name || v.size} ({v.sku})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <dl className="product-id-list">
                <dt>Image ID</dt><dd>{editing.publicId}</dd>
                <dt>Media asset ID</dt><dd>{editing.mediaAssetId || '—'}</dd>
                <dt>URL</dt><dd><a href={editing.url} target="_blank" rel="noreferrer">{editing.url}</a></dd>
              </dl>
            </div>
            <div className="modal-actions">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setEditing(null)} disabled={savingEdit}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDelete && (
        <div className="modal-backdrop" style={{ zIndex: 120 }} onClick={() => !deleting && setConfirmDelete(null)}>
          <div className="confirm-box" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Remove image?</h3>
            <p className="muted">
              Remove “{confirmDelete.altText || 'this image'}” from the product?
              {removingLastImageOfActive && ' This is the only image — an ACTIVE product must have at least one.'}
            </p>
            <div className="btn-row">
              <button data-modal-close type="button" className="btn ghost" onClick={() => setConfirmDelete(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="btn" style={{ background: '#b42318', color: '#fff' }} onClick={handleDelete} disabled={deleting}>
                {deleting ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
