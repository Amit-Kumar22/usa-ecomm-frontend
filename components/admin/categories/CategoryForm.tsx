'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Edit3, ImagePlus, Upload, X } from 'lucide-react';
import { adminCategoryService } from '../../../services/admin/admin-category.service';
import { adminMediaService } from '../../../services/admin/admin-media.service';
import type { AdminCategory, CategoryRequest } from '../../../types/category.types';

interface CategoryFormProps {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  categoryId?: string | null;
  categories: AdminCategory[];
  token: string | null;
  onClose: () => void;
  /** `message` is passed only when a new item was created. */
  onSaved: (message?: string) => void;
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export default function CategoryForm({
  open,
  mode: initialMode,
  categoryId,
  categories,
  token,
  onClose,
  onSaved,
}: CategoryFormProps) {
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode);
  const [category, setCategory] = useState<AdminCategory | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('');
  const [active, setActive] = useState(true);
  const [imageAssetId, setImageAssetId] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const parentOptions = categories.filter((c) => c.publicId !== categoryId);

  const loadCategory = async (id: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await adminCategoryService.get(id, token);
      setCategory(data);
      setName(data.name ?? '');
      setSlug(data.slug ?? '');
      setDescription(data.description ?? '');
      setParentId(data.parentId ?? '');
      setSortOrder(data.sortOrder === null || data.sortOrder === undefined ? '' : String(data.sortOrder));
      setActive(data.active ?? true);
      setImageAssetId(data.imageAssetId ?? '');
      setImagePreview(data.imageUrl ?? '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load category details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError('');
    setSuccess('');
    setCategory(null);
    setSlugTouched(initialMode !== 'create');

    if (initialMode === 'create') {
      setName('');
      setSlug('');
      setDescription('');
      setParentId('');
      setSortOrder('');
      setActive(true);
      setImageAssetId('');
      setImagePreview('');
    } else if (categoryId) {
      loadCategory(categoryId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, categoryId]);

  if (!open) return null;

  const isReadOnly = mode === 'view';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const media = await adminMediaService.upload(file, token);
      if (!media?.publicId) {
        throw new Error('Media upload succeeded but no mediaAssetId was returned.');
      }
      const completed = await adminMediaService.complete(media.publicId, token);
      if (completed?.status && completed.status !== 'READY') {
        throw new Error('Media asset is not READY yet.');
      }
      setImageAssetId(completed?.publicId || media.publicId);
      setImagePreview(completed?.url || media.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const buildPayload = (): CategoryRequest => {
    return {
      active,
      description: description.trim(),
      imageAssetId: imageAssetId.trim() || null,
      name: name.trim(),
      parentId: parentId || null,
      slug: slug.trim() || slugify(name),
      sortOrder: sortOrder === '' ? 0 : Number(sortOrder),
    };
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || savingRef.current) return;
    if (!name.trim()) {
      setError('Category name is required.');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = buildPayload();
      let saved: AdminCategory;
      if (category?.publicId) {
        saved = await adminCategoryService.update(category.publicId, payload, token);
        setSuccess('Category updated successfully.');
      } else {
        await adminCategoryService.create(payload, token);
        onSaved('Category created successfully.');
        onClose();
        return;
      }
      setCategory(saved);
      setName(saved.name ?? name);
      setSlug(saved.slug ?? slug);
      setDescription(saved.description ?? description);
      setParentId(saved.parentId ?? parentId);
      setSortOrder(
        saved.sortOrder === null || saved.sortOrder === undefined
          ? sortOrder
          : String(saved.sortOrder),
      );
      setActive(saved.active ?? active);
      setImageAssetId(saved.imageAssetId ?? imageAssetId);
      setImagePreview(saved.imageUrl ?? imagePreview);
      onSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save category');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !saving && !uploading && onClose()}>
      <div
        className="modal"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <h3 style={{ margin: 0 }}>
            {mode === 'create'
              ? 'Add Category'
              : mode === 'view'
                ? category?.name || 'Category Details'
                : `Edit: ${category?.name || 'Category'}`}
          </h3>
          <button data-modal-close
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}
          >
            <X size={16} />
          </button>
        </div>

        {mode === 'view' && category && (
          <div style={{ marginBottom: 12 }}>
            <button
              type="button"
              className="btn ghost small"
              onClick={() => setMode('edit')}
            >
              <Edit3 size={14} /> Edit
            </button>
          </div>
        )}

        {loading ? (
          <div className="muted" style={{ padding: 40, textAlign: 'center' }}>
            Loading category details...
          </div>
        ) : (
          <>
            {error && (
              <div className="auth-error" style={{ marginBottom: 14 }}>
                {error}
              </div>
            )}
            {success && (
              <div className="auth-success" style={{ marginBottom: 14 }}>
                {success}
              </div>
            )}

            <form id="category-crud-form" onSubmit={handleSave}>
              <div className="modal-grid">
                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Name *
                  <input
                    value={name}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      const val = e.target.value;
                      setName(val);
                      if (!slugTouched && mode === 'create') {
                        setSlug(slugify(val));
                      }
                    }}
                    placeholder="e.g. Sweets & Snacks"
                    required
                  />
                </label>

                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Slug
                  <input
                    value={slug}
                    disabled={isReadOnly}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value);
                    }}
                    placeholder="sweets-snacks"
                  />
                </label>

                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Description
                  <textarea
                    rows={3}
                    value={description}
                    disabled={isReadOnly}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Short description of the category"
                  />
                </label>

                <label className="field">
                  Parent Category
                  <select
                    value={parentId}
                    disabled={isReadOnly}
                    onChange={(e) => setParentId(e.target.value)}
                  >
                    <option value="">None (top level)</option>
                    {parentOptions.map((c) => (
                      <option key={c.publicId} value={c.publicId}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field">
                  Sort Order
                  <input
                    type="number"
                    min="0"
                    value={sortOrder}
                    disabled={isReadOnly}
                    onChange={(e) => setSortOrder(e.target.value)}
                    placeholder="10"
                  />
                </label>

                <label className="field">
                  Status
                  <select
                    value={active ? 'true' : 'false'}
                    disabled={isReadOnly}
                    onChange={(e) => setActive(e.target.value === 'true')}
                  >
                    <option value="true">Active</option>
                    <option value="false">Inactive</option>
                  </select>
                </label>

                <label className="field" style={{ gridColumn: '1 / -1' }}>
                  Image Asset ID
                  <input
                    value={imageAssetId}
                    disabled={isReadOnly}
                    onChange={(e) => setImageAssetId(e.target.value)}
                    placeholder="media asset id (optional)"
                  />
                </label>

                {!isReadOnly && (
                  <div className="field" style={{ gridColumn: '1 / -1' }}>
                    Upload Image
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <label
                        className="btn ghost small"
                        style={{ cursor: uploading ? 'not-allowed' : 'pointer' }}
                      >
                        <Upload size={14} /> {uploading ? 'Uploading...' : 'Choose File'}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          disabled={uploading}
                          onChange={handleFileChange}
                        />
                      </label>
                      {imagePreview && (
                        <img
                          src={imagePreview}
                          alt="preview"
                          style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--line)' }}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            </form>

            {isReadOnly && imagePreview && (
              <div style={{ marginTop: 12 }}>
                <img
                  src={imagePreview}
                  alt={name}
                  style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 12, border: '1px solid var(--line)' }}
                />
              </div>
            )}
          </>
        )}

        <div
          style={{
            padding: '14px 0 0',
            borderTop: '1px solid var(--line)',
            marginTop: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
          }}
        >
          <button type="button" className="btn ghost" onClick={onClose} disabled={saving || uploading}>
            {isReadOnly ? 'Close' : 'Cancel'}
          </button>
          {!isReadOnly && (
            <button
              type="submit"
              form="category-crud-form"
              className="btn primary"
              disabled={saving || loading || uploading}
            >
              {saving ? 'Saving...' : category?.publicId ? 'Save Changes' : 'Create Category'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
