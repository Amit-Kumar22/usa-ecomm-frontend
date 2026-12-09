'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronRight, Heart, Minus, Plus, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import ProductGrid from './ProductGrid';
import ProductReviewsSection from '../reviews/ProductReviewsSection';
import CartQuantityControl from '../cart/CartQuantityControl';
import StoreHeader from '../layout/StoreHeader';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import {
  categoryHref,
  clampQuantity,
  discountPercent,
  formatMoney,
  stockLabel,
  stockTone,
} from '../../lib/catalog';
import type { ProductDetail, ProductSummary, NutritionFacts } from '../../types/product.types';
import type { CategoryRef } from '../../types/category.types';

const NUTRITION_FIELDS: Array<{ key: keyof NutritionFacts; label: string; unit: string }> = [
  { key: 'caloriesKcal', label: 'Calories', unit: 'kcal' },
  { key: 'proteinMg', label: 'Protein', unit: 'mg' },
  { key: 'totalFatMg', label: 'Total Fat', unit: 'mg' },
  { key: 'saturatedFatMg', label: 'Saturated Fat', unit: 'mg' },
  { key: 'transFatMg', label: 'Trans Fat', unit: 'mg' },
  { key: 'cholesterolMg', label: 'Cholesterol', unit: 'mg' },
  { key: 'sodiumMg', label: 'Sodium', unit: 'mg' },
  { key: 'totalCarbohydrateMg', label: 'Carbohydrates', unit: 'mg' },
  { key: 'dietaryFiberMg', label: 'Dietary Fiber', unit: 'mg' },
  { key: 'totalSugarsMg', label: 'Total Sugars', unit: 'mg' },
  { key: 'addedSugarsMg', label: 'Added Sugars', unit: 'mg' },
];

function humanizeEnum(value: string): string {
  return value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function NutritionSection({ nutrition }: { nutrition: NutritionFacts }) {
  const rows = NUTRITION_FIELDS.filter((field) => {
    const value = nutrition[field.key];
    return value !== null && value !== undefined && value !== '';
  });

  return (
    <div className="nutrition-card">
      <h3>Nutrition Information</h3>
      {(nutrition.servingSize || nutrition.servingsPerContainer) && (
        <div className="nutrition-serving">
          {nutrition.servingSize && <span><b>Serving size:</b> {nutrition.servingSize}</span>}
          {nutrition.servingsPerContainer && <span><b>Servings per container:</b> {nutrition.servingsPerContainer}</span>}
        </div>
      )}
      {rows.length > 0 ? (
        <div className="nutrition-grid">
          {rows.map((field) => (
            <div key={field.key} className="nutrition-row">
              <span>{field.label}</span>
              <b>{String(nutrition[field.key])} {field.unit}</b>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">Nutrition details are not available.</p>
      )}
    </div>
  );
}

export default function ProductDetailClient({
  product,
  related,
}: {
  product: ProductDetail;
  related: ProductSummary[];
}) {
  const router = useRouter();
  const { items } = useCart();
  const { isWishlisted, toggle } = useWishlist();
  const wishlisted = isWishlisted(product.publicId);

  const variants = useMemo(() => product.variants || [], [product.variants]);
  const images = useMemo(() => (product.images || []).filter((img) => img && img.url), [product.images]);
  const shortDescription = product.shortDescription?.trim();
  const productDescription = product.description?.trim();
  const visibleDescription = shortDescription || productDescription;
  const expandedDescription =
    productDescription && shortDescription && productDescription !== shortDescription ? productDescription : null;
  const hasProductDetails = Boolean(
    expandedDescription ||
      product.tags?.length ||
      product.ingredients ||
      product.allergens?.length ||
      product.countryOfOrigin ||
      product.originPlace ||
      product.originStory ||
      product.storageInstructions ||
      product.shelfLifeDays ||
      product.fragile ||
      product.nutrition,
  );

  const initialVariant = useMemo(
    () => variants.find((v) => v.stockStatus !== 'OUT_OF_STOCK') || variants[0] || null,
    [variants],
  );

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(initialVariant?.publicId ?? null);
  const [imageIndex, setImageIndex] = useState(0);
  const [qty, setQty] = useState(1);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.publicId === selectedVariantId) ?? null,
    [variants, selectedVariantId],
  );

  const stockStatus = selectedVariant?.stockStatus ?? product.stockStatus;
  const outOfStock = stockStatus === 'OUT_OF_STOCK';
  const maxQty = selectedVariant?.maxQtyPerOrder ?? null;
  const displayPrice = selectedVariant?.price ?? null;
  const displayCompare = selectedVariant?.compareAtPrice ?? null;
  const discount = discountPercent(displayPrice, displayCompare);
  const variantId = selectedVariant?.publicId ?? null;
  const inCart = variantId ? items.some((item) => item.variantId === variantId) : false;

  const mainImage = images[imageIndex] || images[0] || null;

  const categoryPath: CategoryRef[] = useMemo(() => {
    if (product.breadcrumbs && product.breadcrumbs.length > 0) return product.breadcrumbs;
    return product.category ? [product.category] : [];
  }, [product.breadcrumbs, product.category]);

  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push('/shop');
  };

  const selectVariant = (id: string) => {
    setSelectedVariantId(id);
    setQty(1);
  };

  return (
    <main className="product-page">
      <StoreHeader showSubNav />

      <div className="product-page-top">
        <nav className="wrap product-breadcrumb" aria-label="Breadcrumb">
          <button type="button" className="product-back" onClick={goBack}>
            <ArrowLeft size={15} /> Back
          </button>
          <span className="product-crumb-trail">
            <Link href="/">Home</Link>
            <ChevronRight size={12} />
            <Link href="/shop">Shop</Link>
            {categoryPath.map((crumb) => (
              <React.Fragment key={crumb.slug}>
                <ChevronRight size={12} />
                <Link href={categoryHref(crumb.slug)}>{crumb.name}</Link>
              </React.Fragment>
            ))}
            <ChevronRight size={12} />
            <span aria-current="page">{product.name}</span>
          </span>
        </nav>
      </div>

      <section className="wrap detail-grid">
        <div className="detail-gallery">
          <div className="detail-main-image">
            {mainImage ? (
              <img src={mainImage.url} alt={mainImage.altText || product.name} />
            ) : (
              <div className="detail-image-fallback" aria-hidden>
                <UtensilsCrossed size={48} strokeWidth={1.2} />
              </div>
            )}
            {discount > 0 && <span className="sale detail-sale">-{discount}%</span>}
            {product.veg === true && <span className="detail-badge veg-badge">VEG</span>}
            {product.veg === false && <span className="detail-badge nonveg-badge">NON-VEG</span>}
          </div>
          {images.length > 1 && (
            <div className="detail-thumbs">
              {images.map((img, i) => (
                <button
                  key={img.publicId || i}
                  type="button"
                  className={`detail-thumb${i === imageIndex ? ' active' : ''}`}
                  onClick={() => setImageIndex(i)}
                  aria-label={`View image ${i + 1}`}
                >
                  <img src={img.url} alt={img.altText || product.name} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-copy">
          <p className="eyebrow">{product.brand || 'AUTHENTICALLY BIHARI'}</p>
          <h1>{product.name}</h1>
          {visibleDescription && <p className="detail-sub">{visibleDescription}</p>}

          <div className="detail-meta">
            {product.category && (
              <Link className="detail-meta-link" href={categoryHref(product.category.slug)}>
                {product.category.name}
              </Link>
            )}
            <span className={`badge ${stockTone(stockStatus)}`}>{stockLabel(stockStatus) || 'Availability'}</span>
            {product.veg !== undefined && (
              <span className="detail-diet">
                <span className={`veg-mark ${product.veg ? 'veg' : 'nonveg'}`} />
                {product.veg ? 'Vegetarian' : 'Non-vegetarian'}
              </span>
            )}
          </div>

          <div className="detail-price">
            <b>{displayPrice ? formatMoney(displayPrice) : '—'}</b>
            {displayCompare && <del>{formatMoney(displayCompare)}</del>}
            {discount > 0 && <span>Save {discount}%</span>}
          </div>

          {variants.length > 0 && (
            <div className="variant-block">
              <div className="option-label"><b>Choose variant</b></div>
              <div className="pack-options">
                {variants.map((v) => (
                  <button
                    key={v.publicId}
                    type="button"
                    className={selectedVariant?.publicId === v.publicId ? 'selected' : ''}
                    onClick={() => selectVariant(v.publicId)}
                  >
                    <span>{v.name}</span>
                    <small>{formatMoney(v.price)}</small>
                  </button>
                ))}
              </div>
              {selectedVariant && (
                <div className="variant-details">
                  <span><b>SKU:</b> {selectedVariant.sku || '—'}</span>
                  {selectedVariant.netWeightG ? <span><b>Net weight:</b> {selectedVariant.netWeightG} g</span> : null}
                  {selectedVariant.maxQtyPerOrder ? <span><b>Max per order:</b> {selectedVariant.maxQtyPerOrder}</span> : null}
                  <span className={`badge ${stockTone(selectedVariant.stockStatus)}`}>{stockLabel(selectedVariant.stockStatus)}</span>
                </div>
              )}
            </div>
          )}

          <div className="detail-buy">
            {!inCart && (
              <div className="quantity">
                <button
                  type="button"
                  onClick={() => setQty((q) => clampQuantity(q - 1, maxQty))}
                  aria-label="Decrease quantity"
                >
                  <Minus size={15} />
                </button>
                <b>{qty}</b>
                <button
                  type="button"
                  onClick={() => setQty((q) => clampQuantity(q + 1, maxQty))}
                  disabled={maxQty !== null && qty >= maxQty}
                  aria-label="Increase quantity"
                >
                  <Plus size={15} />
                </button>
              </div>
            )}
            <CartQuantityControl
              variantId={variantId}
              quantity={qty}
              maxQuantity={maxQty}
              disabled={outOfStock}
              addClassName="detail-add"
              stepperClassName="detail-stepper"
              addLabel={<><ShoppingBag size={17} /> {outOfStock ? 'Out of stock' : 'Add to cart'}</>}
              ariaLabel={`Add ${product.name} to cart`}
            />
            <button
              type="button"
              className={`detail-wishlist${wishlisted ? ' liked' : ''}`}
              onClick={() => void toggle(product.publicId)}
              aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            >
              <Heart size={19} fill={wishlisted ? 'currentColor' : 'none'} />
            </button>
          </div>

          {hasProductDetails && (
            <details className="product-detail-disclosure">
              <summary>Product details</summary>
              {expandedDescription && <p className="detail-description">{expandedDescription}</p>}
              {Array.isArray(product.tags) && product.tags.length > 0 && (
                <div className="product-tags detail-tags">
                  {product.tags.map((t) => <span key={t} className="badge">{t}</span>)}
                </div>
              )}

              <div className="product-specs">
                {product.ingredients && (
                  <div className="spec-row"><b>Ingredients</b><span>{product.ingredients}</span></div>
                )}
                {product.allergens && product.allergens.length > 0 && (
                  <div className="spec-row">
                    <b>Allergens</b>
                    <span>{product.allergens.map((a) => humanizeEnum(String(a))).join(', ')}</span>
                  </div>
                )}
                {product.countryOfOrigin && (
                  <div className="spec-row"><b>Country of origin</b><span>{product.countryOfOrigin}</span></div>
                )}
                {product.originPlace && (
                  <div className="spec-row"><b>Origin place</b><span>{product.originPlace}</span></div>
                )}
                {product.originStory && (
                  <div className="spec-row"><b>Origin story</b><span>{product.originStory}</span></div>
                )}
                {product.storageInstructions && (
                  <div className="spec-row"><b>Storage</b><span>{product.storageInstructions}</span></div>
                )}
                {product.shelfLifeDays ? (
                  <div className="spec-row"><b>Shelf life</b><span>{product.shelfLifeDays} days</span></div>
                ) : null}
                {product.fragile && (
                  <div className="spec-row"><b>Handling</b><span>Fragile — handle with care</span></div>
                )}
              </div>

              {product.nutrition && <NutritionSection nutrition={product.nutrition} />}
            </details>
          )}
        </div>
      </section>

      <ProductReviewsSection product={product} />

      {related && related.length > 0 && (
        <section className="section wrap related-section">
          <div className="section-head">
            <div>
              <p className="eyebrow">YOU MAY ALSO LIKE</p>
              <h2>Related products</h2>
            </div>
            <Link className="text-link" href="/shop">View all</Link>
          </div>
          <ProductGrid products={related} gridClassName="product-grid" />
        </section>
      )}
    </main>
  );
}
