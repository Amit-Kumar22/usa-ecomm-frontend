'use client';

import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { adminCollectionService } from '../../../services/admin/admin-collection.service';
import type { AdminCollection, CollectionRequest } from '../../../types/collection.types';
import MediaUploader from '../media/MediaUploader';

interface CollectionFormProps {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  collectionId?: string | null;
  token: string | null;
  onClose: () => void;
  /** `message` is passed only when a new item was created. */
  onSaved: (message?: string) => void;
}

function slugify(value: string) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export default function CollectionForm({
  open,
  mode: initialMode,
  collectionId,
  token,
  onClose,
  onSaved,
}: CollectionFormProps) {
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode);
  const [collection, setCollection] = useState<AdminCollection | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [imageAssetId, setImageAssetId] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [showOnHome, setShowOnHome] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [active, setActive] = useState(true);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadCollection = async (id: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await adminCollectionService.get(id, token);
      setCollection(data);
      setName(data.name ?? '');
      setSlug(data.slug ?? '');
      setSlugTouched(true);
      setDescription(data.description ?? '');
      setImageAssetId(data.imageAssetId ?? null);
      setImagePreview(data.imageUrl ?? '');
      setShowOnHome(data.showOnHome ?? false);
      setSortOrder(data.sortOrder ?? 0);
      setActive(data.active ?? true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load collection');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setSuccess('');
    setCollection(null);
    setLoading(false);
    setSaving(false);
    setUploading(false);

    if (initialMode === 'create') {
      setName('');
      setSlug('');
      setSlugTouched(false);
      setDescription('');
      setImageAssetId(null);
      setImagePreview('');
      setShowOnHome(false);
      setSortOrder(0);
      setActive(true);
    } else if (collectionId) {
      loadCollection(collectionId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, collectionId]);

  if (!open) return null;

  const isReadOnly = mode === 'view';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || savingRef.current) return;

    if (!name.trim()) {
      setError('Collection name is required.');
      return;
    }
    if (!slug.trim()) {
      setError('Collection slug is required.');
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug.trim())) {
      setError('Slug may contain only lowercase letters, numbers, and single hyphens.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');
    setSuccess('');

    const payload: CollectionRequest = {
      active,
      description: description.trim(),
      imageAssetId,
      name: name.trim(),
      showOnHome,
      slug: slug.trim(),
      sortOrder,
    };

    try {
      let saved: AdminCollection;
      if (collection?.publicId) {
        saved = await adminCollectionService.update(collection.publicId, payload, token);
        setSuccess('Collection updated successfully.');
      } else {
        await adminCollectionService.create(payload, token);
        onSaved('Collection created successfully.');
        onClose();
        return;
      }
      setCollection(saved);
      setImageAssetId(saved.imageAssetId ?? imageAssetId);
      setImagePreview(saved.imageUrl ?? imagePreview);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save collection');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !saving && !uploading && onClose()}>
      <div className="modal" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>
            {mode === 'create' ? 'Add Collection' : mode === 'view' ? collection?.name || 'Collection Details' : `Edit: ${collection?.name || 'Collection'}`}
          </h3>
          <button data-modal-close type="button" className="icon-btn" onClick={onClose} disabled={saving} aria-label="Close" style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}>
            <X size={16} />
          </button>
        </div>

        {mode === 'view' && collection && (
          <div style={{ marginBottom: 12 }}>
            <button type="button" className="btn ghost small" onClick={() => setMode('edit')}>
              Edit
            </button>
          </div>
        )}

        {loading ? (
          <div className="muted" style={{ padding: 40, textAlign: 'center' }}>Loading collection details...</div>
        ) : (
          <>
            {error && <div className="auth-error" style={{ marginBottom: 14 }}>{error}</div>}
            {success && <div className="auth-success" style={{ marginBottom: 14 }}>{success}</div>}

            <form id="collection-crud-form" onSubmit={handleSave}>
              <div className="modal-grid">
                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Collection Name *
                  <input
                    value={name}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setName(nextName);
                      if (!slugTouched) setSlug(slugify(nextName));
                    }}
                    placeholder="e.g. Summer Festival Essentials"
                    required
                  />
                </label>

                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Slug *
                  <input
                    value={slug}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(slugify(e.target.value));
                    }}
                    placeholder="e.g. summer-festival-essentials"
                    pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                    required
                  />
                </label>

                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Description
                  <textarea
                    value={description}
                    disabled={isReadOnly}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short description shown on the storefront."
                    rows={3}
                  />
                </label>

                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  Collection Image
                  {isReadOnly ? (
                    imagePreview ? (
                      <img src={imagePreview} alt={name} style={{ width: '100%', maxHeight: 200, objectFit: 'contain', borderRadius: 8, border: '1px solid var(--line)' }} />
                    ) : (
                      <span className="muted">No image</span>
                    )
                  ) : (
                    <MediaUploader
                      token={token}
                      value={imageAssetId}
                      onChange={(id, asset) => {
                        setImageAssetId(id);
                        setImagePreview(id ? asset?.url ?? '' : '');
                      }}
                      disabled={isReadOnly}
                      maxSizeMB={5}
                    />
                  )}
                </div>

                <label className="field">
                  Show on Home
                  <select value={showOnHome ? 'true' : 'false'} disabled={isReadOnly} onChange={(e) => setShowOnHome(e.target.value === 'true')}>
                    <option value="false">No</option>
                    <option value="true">Yes</option>
                  </select>
                </label>

                <label className="field">
                  Sort Order
                  <input type="number" min="0" value={sortOrder} disabled={isReadOnly} onChange={(e) => setSortOrder(Number(e.target.value) || 0)} />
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
            {isReadOnly && collection && (
              <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
                  Assigned Products ({collection.productIds?.length ?? collection.products?.length ?? 0})
                </div>
                {collection.products?.length ? (
                  <div style={{ display: 'grid', gap: 6 }}>
                    {collection.products.map((product) => (
                      <div key={product.publicId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 8, border: '1px solid var(--line)', borderRadius: 8 }}>
                        {product.imageUrl && <img src={product.imageUrl} alt="" style={{ width: 32, height: 32, objectFit: 'cover', borderRadius: 6 }} />}
                        <span>{product.name}</span>
                        {product.sku && <small className="muted">{product.sku}</small>}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="muted" style={{ fontSize: 12 }}>The API did not include assigned product details.</div>
                )}
              </div>
            )}
          </>
        )}

        <div style={{ padding: '14px 0 0', borderTop: '1px solid var(--line)', marginTop: 16, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving || uploading}>
            {isReadOnly ? 'Close' : 'Cancel'}
          </button>
          {!isReadOnly && (
            <button type="submit" form="collection-crud-form" className="btn primary" disabled={saving || loading || uploading}>
              {saving ? 'Saving...' : collection?.publicId ? 'Save Changes' : 'Create Collection'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
