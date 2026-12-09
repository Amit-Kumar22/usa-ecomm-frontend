'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  X,
} from 'lucide-react';
import { adminProductService } from '../../../services/admin/admin-product.service';
import type { AdminCategory } from '../../../types/category.types';
import {
  ALLERGEN_OPTIONS,
  type AdminProduct,
  type Allergen,
  type NutritionFacts,
  type ProductRequest,
  type ProductStatus,
} from '../../../types/product.types';
import ProductStatusBadge from './ProductStatusBadge';
import ProductVariants from './ProductVariants';
import ProductImages from './ProductImages';

export type ProductModalTab =
  | 'basic'
  | 'details'
  | 'ingredients'
  | 'nutrition'
  | 'storage'
  | 'seo'
  | 'variants'
  | 'images';

interface ProductFormProps {
  open: boolean;
  mode: 'create' | 'edit' | 'view';
  initialTab?: ProductModalTab;
  productId?: string | null;
  categories: AdminCategory[];
  token: string | null;
  onClose: () => void;
  onSaved: () => void;
}

interface FormState {
  name: string;
  slug: string;
  brand: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  tagsText: string;
  countryOfOrigin: string;
  originPlace: string;
  originStory: string;
  veg: boolean;
  fragile: boolean;
  shelfLifeDays: string;
  hsCode: string;
  ingredients: string;
  allergens: Allergen[];
  storageInstructions: string;
  seoTitle: string;
  seoDescription: string;
  nutrition: {
    servingSize: string;
    servingsPerContainer: string;
    caloriesKcal: string;
    totalFatMg: string;
    saturatedFatMg: string;
    transFatMg: string;
    cholesterolMg: string;
    sodiumMg: string;
    totalCarbohydrateMg: string;
    dietaryFiberMg: string;
    totalSugarsMg: string;
    addedSugarsMg: string;
    proteinMg: string;
  };
}

const emptyNutrition = {
  servingSize: '',
  servingsPerContainer: '',
  caloriesKcal: '',
  totalFatMg: '',
  saturatedFatMg: '',
  transFatMg: '',
  cholesterolMg: '',
  sodiumMg: '',
  totalCarbohydrateMg: '',
  dietaryFiberMg: '',
  totalSugarsMg: '',
  addedSugarsMg: '',
  proteinMg: '',
};

const emptyState: FormState = {
  name: '',
  slug: '',
  brand: '',
  categoryId: '',
  shortDescription: '',
  description: '',
  tagsText: '',
  countryOfOrigin: 'IN',
  originPlace: '',
  originStory: '',
  veg: true,
  fragile: false,
  shelfLifeDays: '',
  hsCode: '',
  ingredients: '',
  allergens: [],
  storageInstructions: '',
  seoTitle: '',
  seoDescription: '',
  nutrition: { ...emptyNutrition },
};

function strNum(v?: number | null): string {
  return v === null || v === undefined ? '' : String(v);
}

function toFormState(p: AdminProduct): FormState {
  return {
    name: p.name ?? '',
    slug: p.slug ?? '',
    brand: p.brand ?? '',
    categoryId: p.categoryId ?? '',
    shortDescription: p.shortDescription ?? '',
    description: p.description ?? '',
    tagsText: Array.isArray(p.tags) ? p.tags.join(', ') : '',
    countryOfOrigin: p.countryOfOrigin ?? 'IN',
    originPlace: p.originPlace ?? '',
    originStory: p.originStory ?? '',
    veg: p.veg ?? true,
    fragile: p.fragile ?? false,
    shelfLifeDays: strNum(p.shelfLifeDays),
    hsCode: p.hsCode ?? '',
    ingredients: p.ingredients ?? '',
    allergens: Array.isArray(p.allergens) ? p.allergens : [],
    storageInstructions: p.storageInstructions ?? '',
    seoTitle: p.seoTitle ?? '',
    seoDescription: p.seoDescription ?? '',
    nutrition: {
      servingSize: p.nutrition?.servingSize ?? '',
      servingsPerContainer: p.nutrition?.servingsPerContainer ?? '',
      caloriesKcal: strNum(p.nutrition?.caloriesKcal),
      totalFatMg: strNum(p.nutrition?.totalFatMg),
      saturatedFatMg: strNum(p.nutrition?.saturatedFatMg),
      transFatMg: strNum(p.nutrition?.transFatMg),
      cholesterolMg: strNum(p.nutrition?.cholesterolMg),
      sodiumMg: strNum(p.nutrition?.sodiumMg),
      totalCarbohydrateMg: strNum(p.nutrition?.totalCarbohydrateMg),
      dietaryFiberMg: strNum(p.nutrition?.dietaryFiberMg),
      totalSugarsMg: strNum(p.nutrition?.totalSugarsMg),
      addedSugarsMg: strNum(p.nutrition?.addedSugarsMg),
      proteinMg: strNum(p.nutrition?.proteinMg),
    },
  };
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function getPublishChecklistErrors(
  product: AdminProduct | null,
  categories: AdminCategory[],
): string[] {
  if (!product) return ['Product must be saved first.'];
  const missing: string[] = [];

  const cat = categories.find((c) => c.publicId === product.categoryId);
  if (!product.categoryId) {
    missing.push('Category is required.');
  } else if (cat && cat.active === false) {
    missing.push(`Category "${cat.name}" is inactive; select an active category.`);
  }

  const activeVariants = (product.variants || []).filter((v) => v.active);
  if (activeVariants.length === 0) {
    missing.push('At least one active variant (pack size) is required.');
  }

  if (!product.images || product.images.length === 0) {
    missing.push('At least one product image is required.');
  }

  if (!product.ingredients?.trim()) {
    missing.push('Ingredients are required.');
  }

  if (!product.shelfLifeDays || product.shelfLifeDays <= 0) {
    missing.push('Shelf life (days) is required.');
  }

  if (!product.hsCode?.trim()) {
    missing.push('HS Code is required.');
  }

  const n = product.nutrition;
  const requiredNutritionKeys: Array<[keyof NutritionFacts, string]> = [
    ['servingSize', 'Serving Size'],
    ['servingsPerContainer', 'Servings Per Container'],
    ['caloriesKcal', 'Calories'],
    ['totalFatMg', 'Total Fat'],
    ['saturatedFatMg', 'Saturated Fat'],
    ['transFatMg', 'Trans Fat'],
    ['cholesterolMg', 'Cholesterol'],
    ['sodiumMg', 'Sodium'],
    ['totalCarbohydrateMg', 'Total Carbohydrates'],
    ['dietaryFiberMg', 'Dietary Fiber'],
    ['totalSugarsMg', 'Total Sugars'],
    ['addedSugarsMg', 'Added Sugars'],
    ['proteinMg', 'Protein'],
  ];

  const missingNutrition = requiredNutritionKeys
    .filter(([key]) => {
      const val = n?.[key];
      return val === null || val === undefined || val === '';
    })
    .map(([, label]) => label);

  if (missingNutrition.length > 0) {
    missing.push(`Complete Nutrition Facts required (missing: ${missingNutrition.join(', ')}).`);
  }

  return missing;
}

export default function ProductForm({
  open,
  mode: initialMode,
  initialTab = 'basic',
  productId,
  categories,
  token,
  onClose,
  onSaved,
}: ProductFormProps) {
  const [mode, setMode] = useState<'create' | 'edit' | 'view'>(initialMode);
  const [tab, setTab] = useState<ProductModalTab>(initialTab);
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [form, setForm] = useState<FormState>(emptyState);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);

  const loadProduct = async (id: string) => {
    setLoading(true);
    setError('');
    try {
      const data = await adminProductService.get(id, token);
      setProduct(data);
      setForm(toFormState(data));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load product details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setTab(initialTab);
    setError('');
    setSuccess('');
    setSlugTouched(initialMode !== 'create');

    if (initialMode === 'create') {
      setProduct(null);
      setForm({
        ...emptyState,
        categoryId: categories.find((c) => c.active !== false)?.publicId ?? categories[0]?.publicId ?? '',
      });
    } else if (productId) {
      loadProduct(productId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode, initialTab, productId]);

  const publishErrors = useMemo(
    () => getPublishChecklistErrors(product, categories),
    [product, categories],
  );

  if (!open) return null;

  const isReadOnly = mode === 'view';

  const toggleAllergen = (a: Allergen) => {
    if (isReadOnly) return;
    setForm((prev) => ({
      ...prev,
      allergens: prev.allergens.includes(a)
        ? prev.allergens.filter((x) => x !== a)
        : [...prev.allergens, a],
    }));
  };

  const buildPayload = (): ProductRequest => {
    const n = form.nutrition;
    const nutritionObj: NutritionFacts = {};
    if (n.servingSize.trim()) nutritionObj.servingSize = n.servingSize.trim();
    if (n.servingsPerContainer.trim()) nutritionObj.servingsPerContainer = n.servingsPerContainer.trim();
    if (n.caloriesKcal !== '') nutritionObj.caloriesKcal = Number(n.caloriesKcal);
    if (n.totalFatMg !== '') nutritionObj.totalFatMg = Number(n.totalFatMg);
    if (n.saturatedFatMg !== '') nutritionObj.saturatedFatMg = Number(n.saturatedFatMg);
    if (n.transFatMg !== '') nutritionObj.transFatMg = Number(n.transFatMg);
    if (n.cholesterolMg !== '') nutritionObj.cholesterolMg = Number(n.cholesterolMg);
    if (n.sodiumMg !== '') nutritionObj.sodiumMg = Number(n.sodiumMg);
    if (n.totalCarbohydrateMg !== '') nutritionObj.totalCarbohydrateMg = Number(n.totalCarbohydrateMg);
    if (n.dietaryFiberMg !== '') nutritionObj.dietaryFiberMg = Number(n.dietaryFiberMg);
    if (n.totalSugarsMg !== '') nutritionObj.totalSugarsMg = Number(n.totalSugarsMg);
    if (n.addedSugarsMg !== '') nutritionObj.addedSugarsMg = Number(n.addedSugarsMg);
    if (n.proteinMg !== '') nutritionObj.proteinMg = Number(n.proteinMg);

    const tags = Array.from(
      new Set(
        form.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    );

    const payload: ProductRequest = {
      name: form.name.trim(),
      categoryId: form.categoryId,
      allergens: form.allergens,
      tags,
      veg: form.veg,
      fragile: form.fragile,
    };

    if (form.slug.trim()) payload.slug = form.slug.trim();
    if (form.brand.trim()) payload.brand = form.brand.trim();
    if (form.shortDescription.trim()) payload.shortDescription = form.shortDescription.trim();
    if (form.description.trim()) payload.description = form.description.trim();
    if (form.ingredients.trim()) payload.ingredients = form.ingredients.trim();
    if (form.originPlace.trim()) payload.originPlace = form.originPlace.trim();
    if (form.originStory.trim()) payload.originStory = form.originStory.trim();
    if (form.shelfLifeDays !== '') payload.shelfLifeDays = Number(form.shelfLifeDays);
    if (form.hsCode.trim()) payload.hsCode = form.hsCode.trim();
    if (form.storageInstructions.trim()) payload.storageInstructions = form.storageInstructions.trim();
    if (form.seoTitle.trim()) payload.seoTitle = form.seoTitle.trim();
    if (form.seoDescription.trim()) payload.seoDescription = form.seoDescription.trim();
    if (Object.keys(nutritionObj).length > 0) payload.nutrition = nutritionObj;

    return payload;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;
    if (!form.name.trim()) {
      setError('Product Name is required.');
      setTab('basic');
      return;
    }
    if (!form.categoryId) {
      setError('Category is required.');
      setTab('basic');
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = buildPayload();
      let saved: AdminProduct;
      if (product?.publicId) {
        saved = await adminProductService.update(product.publicId, payload, token);
        setSuccess('Product updated successfully.');
      } else {
        saved = await adminProductService.create(payload, token);
        setSuccess('Product created in DRAFT status. You can now add variants and images.');
        setMode('edit');
      }
      setProduct(saved);
      setForm(toFormState(saved));
      onSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (newStatus: ProductStatus) => {
    if (!product?.publicId) return;
    setError('');
    setSuccess('');

    if (newStatus === 'ACTIVE' && publishErrors.length > 0) {
      setError(`Cannot publish yet: ${publishErrors.join(' ')}`);
      return;
    }

    setPublishing(true);
    try {
      const updated = await adminProductService.updateStatus(product.publicId, newStatus, token);
      setProduct(updated);
      setSuccess(
        newStatus === 'ACTIVE'
          ? 'Product published! It is now live on the public website.'
          : `Product status changed to ${newStatus}.`,
      );
      onSaved();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to change product status');
    } finally {
      setPublishing(false);
    }
  };

  const tabs: Array<{ id: ProductModalTab; label: string }> = [
    { id: 'basic', label: 'Basic Info' },
    { id: 'details', label: 'Details' },
    { id: 'ingredients', label: 'Ingredients & Allergens' },
    { id: 'nutrition', label: 'Nutrition Facts' },
    { id: 'storage', label: 'Storage' },
    { id: 'seo', label: 'SEO' },
    { id: 'variants', label: `Variants (${product?.variants?.length ?? 0})` },
    { id: 'images', label: `Images (${product?.images?.length ?? 0})` },
  ];

  return (
    <div className="modal-backdrop" onClick={() => !saving && !publishing && onClose()}>
      <div
        className="modal product-edit-modal"
        style={{ maxWidth: 880, width: '100%', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="product-edit-header"
          style={{
            padding: '18px 24px',
            borderBottom: '1px solid var(--line)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background: '#fff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {mode !== 'create' && (
              <span className="product-edit-breadcrumb">Catalog / Products /</span>
            )}
            <h3 style={{ margin: 0 }}>
              {mode === 'create'
                ? 'Add New Product'
                : mode === 'view'
                  ? product?.name || 'Product Details'
                  : `Edit: ${product?.name || 'Product'}`}
            </h3>
            {product?.status && <ProductStatusBadge status={product.status} />}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {!isReadOnly && tab !== 'variants' && tab !== 'images' && (
              <button
                type="submit"
                form="product-crud-form"
                className="btn primary small"
                disabled={saving || loading}
              >
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            )}
            {mode === 'view' && product && (
              <button type="button" className="btn ghost small" onClick={() => setMode('edit')}>
                <Edit3 size={14} /> Edit
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close modal"
              style={{ borderRadius: '50%', width: 32, height: 32, display: 'grid', placeItems: 'center' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div
          style={{
            display: 'flex',
            gap: 4,
            padding: '10px 24px',
            borderBottom: '1px solid var(--line)',
            background: '#fdfbf6',
            overflowX: 'auto',
          }}
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              style={{
                border: 'none',
                borderRadius: 8,
                padding: '7px 12px',
                fontSize: 13,
                fontWeight: tab === t.id ? 600 : 500,
                background: tab === t.id ? 'var(--green-dark)' : 'transparent',
                color: tab === t.id ? '#fff' : 'var(--ink)',
                whiteSpace: 'nowrap',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div style={{ padding: 24, overflowY: 'auto', maxHeight: 'calc(90vh - 180px)' }}>
          {loading ? (
            <div className="muted" style={{ padding: 40, textAlign: 'center' }}>
              Loading product details...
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

              {product && product.status !== 'ACTIVE' && (
                <div
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: 12,
                    padding: '12px 14px',
                    marginBottom: 16,
                    background: publishErrors.length === 0 ? '#eef7f1' : '#fffaf0',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    {publishErrors.length === 0 ? (
                      <>
                        <CheckCircle2 size={16} color="var(--green)" />
                        <span>Ready to publish! All backend requirements are met.</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={16} color="#9a6210" />
                        <span>Publish Checklist ({publishErrors.length} remaining):</span>
                      </>
                    )}
                  </div>
                  {publishErrors.length > 0 && (
                    <ul style={{ margin: '6px 0 0 22px', padding: 0, color: '#7a4b0b' }}>
                      {publishErrors.map((msg) => (
                        <li key={msg}>{msg}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <form id="product-crud-form" onSubmit={handleSave}>
                {tab === 'basic' && (
                  <div className="product-edit-layout">
                    <div className="product-edit-main">
                      <section className="product-edit-card">
                        <h4>Basic details</h4>
                        <div className="modal-grid product-basic-grid">
                          <label className="field">
                            Name *
                            <input
                              value={form.name}
                              disabled={isReadOnly}
                              onChange={(e) => {
                                const val = e.target.value;
                                setForm((prev) => ({
                                  ...prev,
                                  name: val,
                                  slug: !slugTouched && mode === 'create' ? slugify(val) : prev.slug,
                                }));
                              }}
                              required
                            />
                          </label>
                          <label className="field">
                            URL slug
                            <input
                              value={form.slug}
                              disabled={isReadOnly}
                              onChange={(e) => {
                                setSlugTouched(true);
                                setForm({ ...form, slug: e.target.value });
                              }}
                            />
                          </label>
                          <label className="field">
                            Brand
                            <input
                              value={form.brand}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, brand: e.target.value })}
                            />
                          </label>
                          <label className="field">
                            Category *
                            <select
                              value={form.categoryId}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                              required
                            >
                              <option value="">Select category...</option>
                              {categories.map((c) => (
                                <option key={c.publicId} value={c.publicId}>
                                  {c.name} {c.active === false ? '(Inactive)' : ''}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="field" style={{ gridColumn: '1 / -1' }}>
                            Short description
                            <input
                              value={form.shortDescription}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                              maxLength={500}
                            />
                          </label>
                          <label className="field" style={{ gridColumn: '1 / -1' }}>
                            Description
                            <textarea
                              rows={3}
                              value={form.description}
                              disabled={isReadOnly}
                              onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                          </label>
                        </div>
                      </section>

                      {product?.publicId && (
                        <section className="product-edit-card product-edit-variants">
                          <div className="panel-head">
                            <h4>Variants</h4>
                            <button type="button" className="btn ghost small" onClick={() => setTab('variants')}>
                              + Add variant
                            </button>
                          </div>
                          <div className="table-wrap">
                            <table className="data-table">
                              <thead>
                                <tr>
                                  <th>SKU</th>
                                  <th>Size</th>
                                  <th>Price (USD)</th>
                                  <th>Weight g</th>
                                  <th>Gross/H/L/H</th>
                                  <th>Low stock at</th>
                                  <th>Actions</th>
                                </tr>
                              </thead>
                              <tbody>
                                {(product.variants || []).map((variant) => (
                                  <tr key={variant.publicId}>
                                    <td>{variant.sku}</td>
                                    <td>{variant.name}</td>
                                    <td>${Number(variant.price?.amount ?? 0).toFixed(2)}</td>
                                    <td>{variant.netWeightG}</td>
                                    <td>{variant.shippingWeightG || '—'}</td>
                                    <td>{variant.maxQtyPerOrder ?? '—'}</td>
                                    <td><button type="button" className="icon-btn" onClick={() => setTab('variants')}>Manage</button></td>
                                  </tr>
                                ))}
                                {(product.variants || []).length === 0 && (
                                  <tr><td colSpan={7} className="muted" style={{ textAlign: 'center' }}>No variants added yet.</td></tr>
                                )}
                              </tbody>
                            </table>
                          </div>
                        </section>
                      )}
                    </div>

                    <aside className="product-edit-side">
                      {product?.publicId && (
                        <section className="product-edit-card">
                          <h4>Photos</h4>
                          <div className="product-photo-grid">
                            {(product.images || []).slice(0, 3).map((image) => (
                              <button
                                key={image.publicId}
                                type="button"
                                className="product-photo-thumb"
                                onClick={() => setTab('images')}
                                title="Manage photos"
                              >
                                <img src={image.url} alt={image.altText || product.name} />
                              </button>
                            ))}
                            {Array.from({ length: Math.max(0, 3 - (product.images?.length || 0)) }).map((_, index) => (
                              <button
                                key={`empty-${index}`}
                                type="button"
                                className="product-photo-thumb product-photo-empty"
                                onClick={() => setTab('images')}
                                title="Add photo"
                              >
                                +
                              </button>
                            ))}
                          </div>
                          <small className="muted">Drag images or click to upload JPG, PNG, WebP</small>
                        </section>
                      )}
                      <section className="product-edit-card product-stock-card">
                        <h4>Stock (read only)</h4>
                        <div className="stock-read-row"><span>Shelf life</span><strong>{form.shelfLifeDays ? `${form.shelfLifeDays} days` : '—'}</strong></div>
                        <div className="stock-read-row"><span>HS code</span><strong>{form.hsCode || '—'}</strong></div>
                        <div className="stock-read-row"><span>Dietary type</span><strong>{form.veg ? 'Vegetarian' : 'Non-vegetarian'}</strong></div>
                        <label className="field">
                          Shelf life (days)
                          <input
                            type="number"
                            min="1"
                            value={form.shelfLifeDays}
                            disabled={isReadOnly}
                            onChange={(e) => setForm({ ...form, shelfLifeDays: e.target.value })}
                          />
                        </label>
                        <label className="field">
                          HS code
                          <input
                            value={form.hsCode}
                            disabled={isReadOnly}
                            onChange={(e) => setForm({ ...form, hsCode: e.target.value })}
                          />
                        </label>
                      </section>
                    </aside>
                  </div>
                )}

                {tab === 'details' && (
                  <div className="modal-grid">
                    <label className="field">
                      Country of Origin
                      <input
                        value={form.countryOfOrigin}
                        disabled
                        title="Managed by backend"
                      />
                    </label>

                    <label className="field">
                      Origin Place
                      <input
                        value={form.originPlace}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, originPlace: e.target.value })}
                        placeholder="Gaya, Bihar"
                      />
                    </label>

                    <label className="field" style={{ gridColumn: '1 / -1' }}>
                      Origin Story
                      <textarea
                        rows={3}
                        value={form.originStory}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, originStory: e.target.value })}
                        placeholder="Handmade in Gaya by a women's self-help group..."
                      />
                    </label>

                    <label className="field">
                      Shelf Life (Days)
                      <input
                        type="number"
                        min="1"
                        max="3650"
                        value={form.shelfLifeDays}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, shelfLifeDays: e.target.value })}
                        placeholder="60"
                      />
                    </label>

                    <label className="field">
                      HS Code (Required to publish)
                      <input
                        value={form.hsCode}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, hsCode: e.target.value })}
                        placeholder="1905.90"
                        pattern="^\d{4}\.?\d{2}(\.?\d{2}){0,2}$"
                        title="6–10 digits; dots allowed (e.g. 1905.90)"
                      />
                    </label>

                    <label className="field">
                      Dietary Type
                      <select
                        value={form.veg ? 'true' : 'false'}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, veg: e.target.value === 'true' })}
                      >
                        <option value="true">Vegetarian (Veg)</option>
                        <option value="false">Non-Vegetarian (Non-Veg)</option>
                      </select>
                    </label>

                    <label
                      className="field"
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'end', paddingBottom: 10 }}
                    >
                      <input
                        type="checkbox"
                        checked={form.fragile}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, fragile: e.target.checked })}
                      />
                      Fragile (requires extra protective packaging)
                    </label>
                  </div>
                )}

                {tab === 'ingredients' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <label className="field">
                      Ingredients (Required to publish)
                      <textarea
                        rows={4}
                        value={form.ingredients}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, ingredients: e.target.value })}
                        placeholder="Whole wheat flour, jaggery, ghee (milk), coconut, fennel, cardamom"
                      />
                    </label>

                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
                        FDA Major Allergens Contained
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {ALLERGEN_OPTIONS.map((opt) => {
                          const checked = form.allergens.includes(opt.value);
                          return (
                            <label
                              key={opt.value}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '7px 12px',
                                borderRadius: 999,
                                border: `1px solid ${checked ? 'var(--green)' : 'var(--line)'}`,
                                background: checked ? '#e8f5ee' : '#fff',
                                color: checked ? 'var(--green-dark)' : 'var(--ink)',
                                fontSize: 13,
                                cursor: isReadOnly ? 'default' : 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={isReadOnly}
                                onChange={() => toggleAllergen(opt.value)}
                              />
                              {opt.label}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'nutrition' && (
                  <div>
                    <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
                      Per serving, as on the US FDA Nutrition Facts panel. Masses are in milligrams (e.g. 1.5 g = 1500 mg). All fields are required before publishing.
                    </p>
                    <div className="modal-grid">
                      <label className="field">
                        Serving Size (servingSize)
                        <input
                          value={form.nutrition.servingSize}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, servingSize: e.target.value },
                            })
                          }
                          placeholder="2 pieces (30 g)"
                        />
                      </label>
                      <label className="field">
                        Servings Per Container (servingsPerContainer)
                        <input
                          value={form.nutrition.servingsPerContainer}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, servingsPerContainer: e.target.value },
                            })
                          }
                          placeholder="About 8"
                        />
                      </label>
                      <label className="field">
                        Calories (caloriesKcal, kcal)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.caloriesKcal}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, caloriesKcal: e.target.value },
                            })
                          }
                          placeholder="140"
                        />
                      </label>
                      <label className="field">
                        Total Fat (totalFatMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.totalFatMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, totalFatMg: e.target.value },
                            })
                          }
                          placeholder="6000"
                        />
                      </label>
                      <label className="field">
                        Saturated Fat (saturatedFatMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.saturatedFatMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, saturatedFatMg: e.target.value },
                            })
                          }
                          placeholder="3500"
                        />
                      </label>
                      <label className="field">
                        Trans Fat (transFatMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.transFatMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, transFatMg: e.target.value },
                            })
                          }
                          placeholder="0"
                        />
                      </label>
                      <label className="field">
                        Cholesterol (cholesterolMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.cholesterolMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, cholesterolMg: e.target.value },
                            })
                          }
                          placeholder="10"
                        />
                      </label>
                      <label className="field">
                        Sodium (sodiumMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.sodiumMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, sodiumMg: e.target.value },
                            })
                          }
                          placeholder="45"
                        />
                      </label>
                      <label className="field">
                        Total Carbohydrates (totalCarbohydrateMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.totalCarbohydrateMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, totalCarbohydrateMg: e.target.value },
                            })
                          }
                          placeholder="20000"
                        />
                      </label>
                      <label className="field">
                        Dietary Fiber (dietaryFiberMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.dietaryFiberMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, dietaryFiberMg: e.target.value },
                            })
                          }
                          placeholder="1000"
                        />
                      </label>
                      <label className="field">
                        Total Sugars (totalSugarsMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.totalSugarsMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, totalSugarsMg: e.target.value },
                            })
                          }
                          placeholder="9000"
                        />
                      </label>
                      <label className="field">
                        Added Sugars (addedSugarsMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.addedSugarsMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, addedSugarsMg: e.target.value },
                            })
                          }
                          placeholder="8000"
                        />
                      </label>
                      <label className="field">
                        Protein (proteinMg, mg)
                        <input
                          type="number"
                          min="0"
                          value={form.nutrition.proteinMg}
                          disabled={isReadOnly}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              nutrition: { ...form.nutrition, proteinMg: e.target.value },
                            })
                          }
                          placeholder="2000"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {tab === 'storage' && (
                  <label className="field">
                    Storage Instructions
                    <textarea
                      rows={4}
                      value={form.storageInstructions}
                      disabled={isReadOnly}
                      onChange={(e) => setForm({ ...form, storageInstructions: e.target.value })}
                      placeholder="Store in a cool, dry place. Keep airtight after opening."
                    />
                  </label>
                )}

                {tab === 'seo' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <label className="field">
                      SEO Title
                      <input
                        value={form.seoTitle}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                        placeholder="Gaya Thekua - Authentic Bihari Sweet | Bihar Basket"
                        maxLength={160}
                      />
                    </label>
                    <label className="field">
                      SEO Description
                      <textarea
                        rows={3}
                        value={form.seoDescription}
                        disabled={isReadOnly}
                        onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                        placeholder="Buy authentic Gaya Thekua made with whole wheat and jaggery..."
                        maxLength={320}
                      />
                    </label>
                  </div>
                )}
              </form>

              {tab === 'variants' && (
                product?.publicId ? (
                  <ProductVariants
                    productId={product.publicId}
                    variants={product.variants || []}
                    token={token}
                    readOnly={isReadOnly}
                    onUpdated={async () => {
                      await loadProduct(product.publicId);
                      onSaved();
                    }}
                  />
                ) : (
                  <div className="empty-state">
                    Save the product first (as Draft) to add pack-size variants.
                  </div>
                )
              )}

              {tab === 'images' && (
                product?.publicId ? (
                  <ProductImages
                    productId={product.publicId}
                    productName={product.name}
                    images={product.images || []}
                    variants={product.variants || []}
                    token={token}
                    readOnly={isReadOnly}
                    onUpdated={async () => {
                      await loadProduct(product.publicId);
                      onSaved();
                    }}
                  />
                ) : (
                  <div className="empty-state">
                    Save the product first (as Draft) to upload and attach images.
                  </div>
                )
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid var(--line)',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {product?.publicId && product.status !== 'ACTIVE' && (
              <button
                type="button"
                className="btn dark small"
                disabled={publishing || saving}
                onClick={() => handleStatusChange('ACTIVE')}
              >
                {publishing ? 'Publishing...' : 'Publish Product'}
              </button>
            )}
            {product?.publicId && product.status === 'ACTIVE' && (
              <button
                type="button"
                className="btn ghost small"
                disabled={publishing || saving}
                onClick={() => handleStatusChange('ARCHIVED')}
              >
                {publishing ? 'Archiving...' : 'Archive Product'}
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn ghost"
              onClick={onClose}
              disabled={saving || publishing}
            >
              Close
            </button>
            {!isReadOnly && tab !== 'variants' && tab !== 'images' && (
              <button
                type="submit"
                form="product-crud-form"
                className="btn primary"
                disabled={saving || loading}
              >
                {saving
                  ? 'Saving...'
                  : product?.publicId
                    ? 'Save Changes'
                    : 'Create Draft Product'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
