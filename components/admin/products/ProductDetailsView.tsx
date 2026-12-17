'use client';

import React from 'react';
import {
  ALLERGEN_OPTIONS,
  APPAREL_GENDER_OPTIONS,
  STITCH_TYPE_OPTIONS,
  type AdminProduct,
  type NutritionFacts,
} from '../../../types/product.types';
import type { AdminCategory } from '../../../types/category.types';
import ProductStatusBadge from './ProductStatusBadge';
import ProductVariants from './ProductVariants';

interface ProductDetailsViewProps {
  product: AdminProduct;
  categories: AdminCategory[];
  token: string | null;
}

function formatDate(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

const text = (v?: string | number | null) => (v === null || v === undefined || v === '' ? '—' : String(v));

/** Nutrition masses are stored in mg; show grams for the large ones like the FDA panel does. */
function grams(mg?: number | null) {
  if (mg === null || mg === undefined) return '—';
  return mg >= 1000 ? `${(mg / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 })} g` : `${mg} mg`;
}

const NUTRITION_ROWS: Array<[keyof NutritionFacts, string, 'g' | 'mg' | 'kcal']> = [
  ['caloriesKcal', 'Calories', 'kcal'],
  ['totalFatMg', 'Total fat', 'g'],
  ['saturatedFatMg', 'Saturated fat', 'g'],
  ['transFatMg', 'Trans fat', 'g'],
  ['cholesterolMg', 'Cholesterol', 'mg'],
  ['sodiumMg', 'Sodium', 'mg'],
  ['totalCarbohydrateMg', 'Total carbohydrates', 'g'],
  ['dietaryFiberMg', 'Dietary fiber', 'g'],
  ['totalSugarsMg', 'Total sugars', 'g'],
  ['addedSugarsMg', 'Added sugars', 'g'],
  ['proteinMg', 'Protein', 'g'],
];

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`product-view-field${wide ? ' wide' : ''}`}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default function ProductDetailsView({ product, categories, token }: ProductDetailsViewProps) {
  const isFood = product.productType !== 'APPAREL';
  const category = categories.find((c) => c.publicId === product.categoryId);
  const apparel = product.apparel ?? null;
  const images = [...(product.images || [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const allergenLabel = (a: string) => ALLERGEN_OPTIONS.find((o) => o.value === a)?.label ?? a;
  const genderLabel = APPAREL_GENDER_OPTIONS.find((o) => o.value === apparel?.gender)?.label ?? apparel?.gender;
  const stitchLabel = STITCH_TYPE_OPTIONS.find((o) => o.value === apparel?.stitchType)?.label ?? apparel?.stitchType;

  return (
    <div className="product-view">
      <section className="product-edit-card">
        <h4>Basic information</h4>
        <dl className="product-view-grid">
          <Field label="Name">{product.name}</Field>
          <Field label="Slug"><code>{product.slug}</code></Field>
          <Field label="Status"><ProductStatusBadge status={product.status} /></Field>
          <Field label="Product type">{product.productType === 'APPAREL' ? 'Apparel' : 'Food'}</Field>
          <Field label="Category">
            {text(product.categoryName || category?.name)}
            {category && category.active === false && <span className="badge red" style={{ marginLeft: 6 }}>Inactive</span>}
          </Field>
          <Field label="Brand">{text(product.brand)}</Field>
          <Field label="Origin place">{text(product.originPlace)}</Field>
          <Field label="Country of origin">{text(product.countryOfOrigin)}</Field>
          <Field label="HS code">{text(product.hsCode)}</Field>
          <Field label="Fragile">{product.fragile ? 'Yes' : 'No'}</Field>
          {isFood && <Field label="Dietary type">{product.veg === false ? 'Non-vegetarian' : 'Vegetarian'}</Field>}
          <Field label="Tags">
            {product.tags?.length ? product.tags.map((t) => <span key={t} className="badge" style={{ marginRight: 4 }}>{t}</span>) : '—'}
          </Field>
          <Field label="Short description" wide>{text(product.shortDescription)}</Field>
          <Field label="Description" wide><span className="product-view-pre">{text(product.description)}</span></Field>
          <Field label="Origin story" wide><span className="product-view-pre">{text(product.originStory)}</span></Field>
        </dl>
      </section>

      {isFood ? (
        <section className="product-edit-card">
          <h4>Food information</h4>
          <dl className="product-view-grid">
            <Field label="Ingredients" wide><span className="product-view-pre">{text(product.ingredients)}</span></Field>
            <Field label="Allergens" wide>{product.allergens?.length ? product.allergens.map(allergenLabel).join(', ') : 'None declared'}</Field>
            <Field label="Shelf life">{product.shelfLifeDays ? `${product.shelfLifeDays} days` : '—'}</Field>
            <Field label="Storage instructions" wide>{text(product.storageInstructions)}</Field>
          </dl>
          <div className="product-nutrition-panel" aria-label="Nutrition facts">
            <div className="product-nutrition-head">
              <strong>Nutrition Facts</strong>
              <span>Serving size: {text(product.nutrition?.servingSize)} · Servings per container: {text(product.nutrition?.servingsPerContainer)}</span>
            </div>
            <table>
              <tbody>
                {NUTRITION_ROWS.map(([key, label, unit]) => {
                  const v = product.nutrition?.[key] as number | null | undefined;
                  return (
                    <tr key={key}>
                      <th>{label}</th>
                      <td>{unit === 'kcal' ? text(v) : unit === 'g' ? grams(v) : v === null || v === undefined ? '—' : `${v} mg`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="product-edit-card">
          <h4>Apparel information</h4>
          <dl className="product-view-grid">
            <Field label="Fabric">{text(apparel?.fabric)}</Field>
            <Field label="Fabric composition">{text(apparel?.fabricComposition)}</Field>
            <Field label="Gender">{text(genderLabel)}</Field>
            <Field label="Stitch type">{text(stitchLabel)}</Field>
            <Field label="Work type">{text(apparel?.workType)}</Field>
            <Field label="Set contents">{text(apparel?.setContents)}</Field>
            <Field label="Care instructions" wide>{text(apparel?.careInstructions)}</Field>
          </dl>
          {apparel?.sizeChart && apparel.sizeChart.rows?.length > 0 ? (
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Size</th>
                    {apparel.sizeChart.columns.map((c) => <th key={c}>{c} ({apparel.sizeChart?.unit.toLowerCase()})</th>)}
                  </tr>
                </thead>
                <tbody>
                  {apparel.sizeChart.rows.map((r) => (
                    <tr key={r.size}>
                      <td style={{ fontWeight: 600 }}>{r.size}</td>
                      {r.values.map((v, i) => <td key={i}>{v}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="muted" style={{ margin: '8px 0 0' }}>No size chart.</p>
          )}
        </section>
      )}

      <section className="product-edit-card">
        <h4>Images ({images.length})</h4>
        {images.length ? (
          <div className="product-image-grid compact">
            {images.map((img, i) => (
              <figure key={img.publicId} className="product-image-card">
                <div className="product-image-thumb">
                  <img src={img.url} alt={img.altText} loading="lazy" />
                  {i === 0 && <span className="badge green product-image-primary">Primary</span>}
                </div>
                <figcaption className="product-image-meta">
                  <div className="product-image-alt" title={img.altText}>{img.altText}</div>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>No images attached.</p>
        )}
      </section>

      <section className="product-edit-card">
        <ProductVariants
          productId={product.publicId}
          productType={product.productType}
          variants={product.variants || []}
          token={token}
          readOnly
          onUpdated={() => undefined}
        />
      </section>

      <section className="product-edit-card">
        <h4>Timeline &amp; SEO</h4>
        <dl className="product-view-grid">
          <Field label="Created">{formatDate(product.createdAt)}</Field>
          <Field label="Last updated">{formatDate(product.updatedAt)}</Field>
          <Field label="Published">{formatDate(product.publishedAt)}</Field>
          <Field label="Product ID"><code>{product.publicId}</code></Field>
          <Field label="SEO title" wide>{text(product.seoTitle)}</Field>
          <Field label="SEO description" wide>{text(product.seoDescription)}</Field>
        </dl>
      </section>
    </div>
  );
}
