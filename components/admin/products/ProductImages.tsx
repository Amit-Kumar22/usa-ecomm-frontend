'use client';

import React, { useState } from 'react';
import { Edit3, ImagePlus, Trash2, Upload } from 'lucide-react';
import { adminMediaService } from '../../../services/admin/admin-media.service';
import { adminImageService } from '../../../services/admin/admin-image.service';
import type { AdminImageResponse } from '../../../types/product.types';
import type { AdminVariant } from '../../../types/variant.types';

interface ProductImagesProps {
  productId: string;
  productName: string;
  images: AdminImageResponse[];
  variants: AdminVariant[];
  token: string | null;
  readOnly?: boolean;
  onUpdated: () => Promise<void> | void;
}

export default function ProductImages({
  productId,
  productName,
  images,
  variants,
  token,
  readOnly = false,
  onUpdated,
}: ProductImagesProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [altText, setAltText] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [variantId, setVariantId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState<AdminImageResponse | null>(null);
  const [editAltText, setEditAltText] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('0');
  const [editVariantId, setEditVariantId] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<AdminImageResponse | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setError('');
    if (file) {
      setPreviewUrl(URL.createObjectURL(file));
      if (!altText) setAltText(productName);
      setSortOrder(String(images.length));
    } else {
      setPreviewUrl('');
    }
  };

  const handleUploadAndAttach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please choose an image file first.');
      return;
    }
    if (!altText.trim()) {
      setError('Alt text is required.');
      return;
    }

    setUploading(true);
    setError('');
    try {
      // 1. Upload binary to /api/v1/admin/media to get mediaAssetId
      const media = await adminMediaService.upload(selectedFile, token);
      if (!media?.publicId) {
        throw new Error('Media upload succeeded but no mediaAssetId was returned.');
      }

      // 2. Verify upload and mark asset READY
      const completed = await adminMediaService.complete(media.publicId, token);
      if (completed?.status && completed.status !== 'READY') {
        throw new Error('Media asset is not READY yet.');
      }

      // 3. Attach mediaAssetId to product
      await adminImageService.attach(
        productId,
        {
          mediaAssetId: media.publicId,
          altText: altText.trim(),
          sortOrder: Number(sortOrder) || 0,
          variantId: variantId || undefined,
        },
        token,
      );

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(null);
      setPreviewUrl('');
      setAltText('');
      setVariantId('');
      setSortOrder(String(images.length + 1));
      await onUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const openEdit = (img: AdminImageResponse) => {
    setEditing(img);
    setEditAltText(img.altText ?? '');
    setEditSortOrder(String(img.sortOrder ?? 0));
    setEditVariantId(img.variantId ?? '');
    setError('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    setError('');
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
      await onUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update image');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    setError('');
    try {
      await adminImageService.remove(confirmDelete.publicId, token);
      setConfirmDelete(null);
      await onUpdated();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete image');
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const variantName = (id?: string | null) => {
    if (!id) return 'All variants';
    return variants.find((v) => v.publicId === id)?.name || id;
  };

  return (
    <div>
      <div style={{ marginBottom: 14 }}>
        <h4 style={{ margin: 0 }}>Product Images ({images.length})</h4>
        <small className="muted">At least one image is required to publish.</small>
      </div>

      {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}

      {!readOnly && (
        <form
          onSubmit={handleUploadAndAttach}
          style={{
            border: '1px dashed var(--line)',
            borderRadius: 12,
            padding: 14,
            background: '#fdfbf6',
            marginBottom: 16,
          }}
        >
          <div className="modal-grid">
            <label className="field" style={{ gridColumn: '1 / -1' }}>
              Select Image (JPEG, PNG, WebP)
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} />
            </label>

            {previewUrl && (
              <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 12 }}>
                <img
                  src={previewUrl}
                  alt="Upload preview"
                  style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }}
                />
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  <div><strong>{selectedFile?.name}</strong></div>
                  <div>{selectedFile ? `${Math.round(selectedFile.size / 1024)} KB` : ''}</div>
                </div>
              </div>
            )}

            <label className="field">
              Alt Text *
              <input
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="e.g. Gaya Thekua, 500 g pack"
                required
              />
            </label>

            <label className="field">
              Sort Order
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              />
            </label>

            <label className="field" style={{ gridColumn: '1 / -1' }}>
              Associated Variant (optional)
              <select value={variantId} onChange={(e) => setVariantId(e.target.value)}>
                <option value="">All variants (general product image)</option>
                {variants.map((v) => (
                  <option key={v.publicId} value={v.publicId}>
                    {v.name} ({v.sku})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn primary small" disabled={uploading || !selectedFile}>
              <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload & Attach Image'}
            </button>
          </div>
        </form>
      )}

      {images.length === 0 ? (
        <div className="empty-state" style={{ padding: 24, border: '1px solid var(--line)', borderRadius: 12 }}>
          <ImagePlus size={28} style={{ margin: '0 auto 8px', color: 'var(--muted)' }} />
          <div>No product images attached yet.</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
          {images.map((img) => (
            <div
              key={img.publicId}
              style={{
                border: '1px solid var(--line)',
                borderRadius: 12,
                overflow: 'hidden',
                background: '#fff',
              }}
            >
              <img
                src={img.url}
                alt={img.altText}
                style={{ width: '100%', height: 130, objectFit: 'cover' }}
              />
              <div style={{ padding: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{img.altText || 'No alt text'}</div>
                <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>
                  Order: {img.sortOrder} · {variantName(img.variantId)}
                </div>
                {!readOnly && (
                  <div className="row-actions">
                    <button type="button" className="icon-btn" onClick={() => openEdit(img)} title="Edit metadata">
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      onClick={() => setConfirmDelete(img)}
                      title="Delete image"
                    >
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
          <form
            className="modal"
            style={{ maxWidth: 440 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEdit}
          >
            <h3>Edit Image Metadata</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="field">
                Alt Text *
                <input
                  value={editAltText}
                  onChange={(e) => setEditAltText(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                Sort Order
                <input
                  type="number"
                  value={editSortOrder}
                  onChange={(e) => setEditSortOrder(e.target.value)}
                />
              </label>
              <label className="field">
                Associated Variant
                <select value={editVariantId} onChange={(e) => setEditVariantId(e.target.value)}>
                  <option value="">All variants</option>
                  {variants.map((v) => (
                    <option key={v.publicId} value={v.publicId}>
                      {v.name} ({v.sku})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn ghost" onClick={() => setEditing(null)} disabled={savingEdit}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={savingEdit}>
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmDelete && (
        <div className="modal-backdrop" style={{ zIndex: 120 }} onClick={() => !deleting && setConfirmDelete(null)}>
          <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
            <h3>Remove image?</h3>
            <p className="muted">Remove “{confirmDelete.altText || 'this image'}” from the product?</p>
            <div className="btn-row">
              <button type="button" className="btn ghost" onClick={() => setConfirmDelete(null)} disabled={deleting}>
                Cancel
              </button>
              <button
                type="button"
                className="btn"
                style={{ background: '#b42318', color: '#fff' }}
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Removing...' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
