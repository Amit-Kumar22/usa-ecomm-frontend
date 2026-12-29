'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronRight, Heart, Minus, Plus, ShoppingBag, Star, UtensilsCrossed, Shirt, ShoppingBag as BagIcon } from 'lucide-react';
import BoughtTogetherSection from './BoughtTogetherSection';
import ProductSlider from './ProductSlider';
import RecentlyViewedSection from '../recently-viewed/RecentlyViewedSection';
import ProductReviewsSection from '../reviews/ProductReviewsSection';
import ProductQuestionsSection from '../questions/ProductQuestionsSection';
import ProductImageLightbox from './ProductImageLightbox';
import ProductDeliveryDetails from './ProductDeliveryDetails';
import CartQuantityControl from '../cart/CartQuantityControl';
import StoreHeader from '../layout/StoreHeader';
import NotifyMeButton, { NOTIFY_QUERY_PARAM } from '../stock-alerts/NotifyMeButton';
import PriceDropAlert, { type PendingPriceAlert } from '../price-alerts/PriceDropAlert';
import { PRICE_ALERT_QUERY } from '../../lib/price-alerts';
import ProductSaleBanner from '../sales/ProductSaleBanner';
import { useProductSale, useSales } from '../../context/SaleContext';
import { saleBadgeText } from '../../lib/sales';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useStockAlerts } from '../../context/StockAlertContext';
import { useRecordProductView } from '../../context/RecentlyViewedContext';
import {
  categoryHref,
  clampQuantity,
  discountPercent,
  moneySaved,
  stockLabel,
  stockTone,
} from '../../lib/catalog';
import { useCurrency } from '../../context/CurrencyContext';
import { formatShipsAround, preorderRemaining as remainingOf, usePreorders } from '../../hooks/use-preorders';
import type { ProductDetail, ProductSummary, NutritionFacts } from '../../types/product.types';
import type { CategoryRef } from '../../types/category.types';
import type { ProductVariant } from '../../types/variant.types';

// FDA Nutrition Facts order. The API sends masses in milligrams (1.5 g = 1500).
const NUTRITION_FIELDS: Array<{ key: keyof NutritionFacts; label: string; unit: 'kcal' | 'mg' }> = [
  { key: 'caloriesKcal', label: 'Calories', unit: 'kcal' },
  { key: 'totalFatMg', label: 'Total Fat', unit: 'mg' },
  { key: 'saturatedFatMg', label: 'Saturated Fat', unit: 'mg' },
  { key: 'transFatMg', label: 'Trans Fat', unit: 'mg' },
  { key: 'cholesterolMg', label: 'Cholesterol', unit: 'mg' },
  { key: 'sodiumMg', label: 'Sodium', unit: 'mg' },
  { key: 'totalCarbohydrateMg', label: 'Total Carbohydrate', unit: 'mg' },
  { key: 'dietaryFiberMg', label: 'Dietary Fiber', unit: 'mg' },
  { key: 'totalSugarsMg', label: 'Total Sugars', unit: 'mg' },
  { key: 'addedSugarsMg', label: 'Added Sugars', unit: 'mg' },
  { key: 'proteinMg', label: 'Protein', unit: 'mg' },
];

function formatNutrient(value: number, unit: 'kcal' | 'mg'): string {
  if (unit === 'kcal') return `${value} kcal`;
  if (value >= 1000) return `${Number((value / 1000).toFixed(1))} g`;
  return `${value} mg`;
}

const SIZE_CHART_UNITS: Record<string, string> = { IN: 'inches', CM: 'cm' };

/** Unique non-empty values in first-seen order (the API lists variants in display order). */
function uniqueBy<T>(items: T[], key: (item: T) => string | null | undefined): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const k = key(item);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const purchasable = (v?: ProductVariant | null) => Boolean(v && v.stockStatus !== 'OUT_OF_STOCK');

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
              <b>{formatNutrient(Number(nutrition[field.key]), field.unit)}</b>
            </div>
          ))}
        </div>
      ) : (
        <p className="muted">Nutrition details are not available.</p>
      )}
    </div>
  );
}

function SizeChart({ sizeChart }: { sizeChart: { columns: string[]; rows: Array<{ size: string; values: string[] }>; unit: string } }) {
  if (!sizeChart?.columns?.length || !sizeChart.rows?.length) return null;
  return (
    <div className="size-chart-card">
      <h3>Size Chart</h3>
      {sizeChart.unit && (
        <p className="size-chart-unit">Measurements in {SIZE_CHART_UNITS[sizeChart.unit] || sizeChart.unit}</p>
      )}
      <div className="size-chart-scroll">
      <table className="size-chart-table">
        <thead>
          <tr>
            <th>Size</th>
            {sizeChart.columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sizeChart.rows.map((row, ri) => (
            <tr key={ri}>
              <td><b>{row.size}</b></td>
              {/* One cell per column, even if a row is short. */}
              {sizeChart.columns.map((_, vi) => (
                <td key={vi}>{row.values?.[vi] || '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

function ApparelSection({ apparel }: { apparel: NonNullable<ProductDetail['apparel']> }) {
  return (
    <div className="apparel-section">
      <h3>Apparel Details</h3>
      <div className="apparel-grid">
        {apparel.fabric && (
          <div className="spec-row"><b>Fabric</b><span>{apparel.fabric}</span></div>
        )}
        {apparel.fabricComposition && (
          <div className="spec-row"><b>Fabric Composition</b><span>{apparel.fabricComposition}</span></div>
        )}
        {apparel.gender && (
          <div className="spec-row"><b>Gender</b><span>{humanizeEnum(apparel.gender)}</span></div>
        )}
        {apparel.stitchType && (
          <div className="spec-row"><b>Stitch Type</b><span>{humanizeEnum(apparel.stitchType)}</span></div>
        )}
        {apparel.workType && (
          <div className="spec-row"><b>Work Type</b><span>{apparel.workType}</span></div>
        )}
        {apparel.setContents && (
          <div className="spec-row"><b>Set Contents</b><span>{apparel.setContents}</span></div>
        )}
        {apparel.careInstructions && (
          <div className="spec-row"><b>Care Instructions</b><span>{apparel.careInstructions}</span></div>
        )}
      </div>
      {apparel.sizeChart && <SizeChart sizeChart={apparel.sizeChart} />}
    </div>
  );
}

export default function ProductDetailClient({
  product,
  related,
  blogPosts,
}: {
  product: ProductDetail;
  related: ProductSummary[];
  /** Recipes and articles that use this product. */
  blogPosts?: React.ReactNode;
}) {
  const router = useRouter();
  const { items } = useCart();
  const { format: formatMoney } = useCurrency();
  const { isWishlisted, toggle } = useWishlist();
  useRecordProductView(product.slug);
  const { activeAlertFor } = useStockAlerts();
  const wishlisted = isWishlisted(product.publicId);
  const productPath = `/products/${encodeURIComponent(product.slug)}`;

  // The API's order (same category, shared tags, then popular) is kept as it is.
  const relatedProducts = useMemo(
    () => (related || []).filter((item) => item?.slug && item.slug !== product.slug).slice(0, 8),
    [related, product.slug],
  );

  const variants = useMemo(() => product.variants || [], [product.variants]);
  const isFood = product.productType === 'FOOD';
  const isApparel = product.productType === 'APPAREL';
  const images = useMemo(() => (product.images || []).filter((img) => img && img.url), [product.images]);
  const shortDescription = product.shortDescription?.trim();
  const productDescription = product.description?.trim();
  const visibleDescription = shortDescription || productDescription;
  const expandedDescription =
    productDescription && shortDescription && productDescription !== shortDescription ? productDescription : null;
  const hasProductDetails = Boolean(
    expandedDescription ||
      product.tags?.length ||
      (!isApparel && (product.ingredients || product.allergens?.length || product.storageInstructions || product.shelfLifeDays || product.nutrition)) ||
      product.countryOfOrigin ||
      product.originPlace ||
      product.originStory ||
      product.fragile ||
      (isApparel && product.apparel),
  );

  const initialVariant = useMemo(() => variants.find(purchasable) || variants[0] || null, [variants]);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(initialVariant?.publicId ?? null);
  /** Variant whose "Notify me" was started before signing in; finished once on return. */
  const [pendingNotifyId, setPendingNotifyId] = useState<string | null>(null);
  const [pendingPriceAlert, setPendingPriceAlert] = useState<PendingPriceAlert | null>(null);
  const [imageIndex, setImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [qty, setQty] = useState(1);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.publicId === selectedVariantId) ?? null,
    [variants, selectedVariantId],
  );

  // Clothing is chosen as colour + size; each pair is one variant.
  const colourOptions = useMemo(
    () => (isApparel ? uniqueBy(variants, (v) => v.colour?.trim()) : []),
    [isApparel, variants],
  );
  const sizeOptions = useMemo(
    () => (isApparel ? uniqueBy(variants, (v) => v.size?.trim()).map((v) => v.size!.trim()) : []),
    [isApparel, variants],
  );
  const useOptionPickers = isApparel && (colourOptions.length > 0 || sizeOptions.length > 0);
  const selectedColour = selectedVariant?.colour?.trim() || '';
  const selectedSize = selectedVariant?.size?.trim() || '';
  const sameColour = (v: ProductVariant, colour: string) => !colourOptions.length || (v.colour?.trim() || '') === colour;
  const sameSize = (v: ProductVariant, size: string) => !sizeOptions.length || (v.size?.trim() || '') === size;

  /** Best variant for a colour/size choice: the exact pair if it can be bought, else the closest that can. */
  const pickVariant = (colour: string, size: string, changed: 'colour' | 'size'): ProductVariant | null => {
    const exact = variants.find((v) => sameColour(v, colour) && sameSize(v, size));
    if (purchasable(exact)) return exact!;
    // An explicit size choice keeps the exact pair even when it is sold out, so the
    // customer can ask to be notified about that colour and size.
    if (changed === 'size' && exact) return exact;
    const keep = variants.filter((v) => (changed === 'colour' ? sameColour(v, colour) : sameSize(v, size)));
    return keep.find(purchasable) || exact || keep[0] || null;
  };
  const colourAvailable = (colour: string) => variants.some((v) => sameColour(v, colour) && purchasable(v));
  const sizeAvailable = (size: string) =>
    variants.some((v) => sameSize(v, size) && sameColour(v, selectedColour) && purchasable(v));
  const sizeExistsAnywhere = (size: string) => variants.some((v) => sameSize(v, size) && purchasable(v));

  const stockStatus = selectedVariant?.stockStatus ?? product.stockStatus;
  const outOfStock = stockStatus === 'OUT_OF_STOCK';
  // Pre-order is only asked about when something is sold out; a failed request offers none.
  const hasSoldOut = outOfStock || variants.some((v) => v.stockStatus === 'OUT_OF_STOCK');
  const { byVariant: preorders, loading: preorderLoading } = usePreorders([product.slug], hasSoldOut);
  // Pre-order only for this exact variant, only while it has no stock, only when the API says
  // available, and never once its remaining pre-order units are used up.
  const preorderFor = (v?: ProductVariant | null) => {
    if (!v || v.stockStatus !== 'OUT_OF_STOCK') return undefined;
    const entry = preorders.get(v.publicId);
    if (entry?.available !== true || remainingOf(entry) === 0) return undefined;
    return entry;
  };
  const preorder = preorderFor(selectedVariant);
  const canPreorder = Boolean(preorder);
  const preorderRemaining = remainingOf(preorder);
  const perOrderMax = selectedVariant?.maxQtyPerOrder ?? null;
  const maxQty = preorderRemaining !== null
    ? Math.min(preorderRemaining, perOrderMax ?? preorderRemaining)
    : perOrderMax;
  const displayPrice = selectedVariant?.price ?? null;
  const displayCompare = selectedVariant?.compareAtPrice ?? null;
  const discount = discountPercent(displayPrice, displayCompare);
  const { loading: salesLoading } = useSales();
  const sale = useProductSale(product.publicId);
  const saved = sale ? moneySaved(displayPrice, displayCompare) : null;
  // A sale that starts, ends or changes while the page is open changes the price: load it again.
  const saleState = sale ? `${sale.saleId}:${sale.percentOff}` : '';
  const seenSaleState = useRef<string | null>(null);
  useEffect(() => {
    if (salesLoading) return;
    if (seenSaleState.current !== null && seenSaleState.current !== saleState) router.refresh();
    seenSaleState.current = saleState;
  }, [salesLoading, saleState, router]);
  const variantId = selectedVariant?.publicId ?? null;
  const cartItem = variantId ? items.find((item) => item.variantId === variantId) : undefined;
  const inCart = Boolean(cartItem);
  // Stock alerts are per variant: only a sold-out variant without pre-order offers "Notify me".
  const showNotify = outOfStock && !canPreorder && Boolean(variantId);
  // The quantity has reached the pre-order cap (not just the per-order limit).
  const preorderLimitReached = canPreorder && preorderRemaining !== null
    && (perOrderMax === null || preorderRemaining <= perOrderMax)
    && (cartItem?.quantity ?? qty) >= preorderRemaining;
  // Pre-order data (or a new variant) can lower the cap after a quantity was chosen.
  useEffect(() => {
    if (maxQty !== null && maxQty > 0 && qty > maxQty) setQty(maxQty);
  }, [maxQty, qty]);

  // Back from the login page with ?notify=<variantId>: select that variant and finish
  // the alert request. The parameter is removed so a reload does not repeat it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get(NOTIFY_QUERY_PARAM);
    if (!requested) return;
    params.delete(NOTIFY_QUERY_PARAM);
    const query = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    const variant = variants.find((v) => v.publicId === requested);
    if (!variant) return;
    setSelectedVariantId(variant.publicId);
    if (!purchasable(variant)) setPendingNotifyId(variant.publicId);
  }, [variants]);

  // Back from the login page with ?priceAlert=<variantId>&alertTarget=<price|any>: select that
  // variant and finish the price alert. The parameters are removed so a reload does not repeat it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get(PRICE_ALERT_QUERY.variant);
    if (!requested) return;
    const target = params.get(PRICE_ALERT_QUERY.target) || 'any';
    params.delete(PRICE_ALERT_QUERY.variant);
    params.delete(PRICE_ALERT_QUERY.target);
    const query = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
    const variant = variants.find((v) => v.publicId === requested);
    if (!variant) return;
    setSelectedVariantId(variant.publicId);
    setPendingPriceAlert({ variantId: variant.publicId, target });
  }, [variants]);

  const mainImage = images[imageIndex] || images[0] || null;

  // Show the selected variant's own photo when there is one; for clothing, a
  // photo of another size in the same colour is the next best match.
  useEffect(() => {
    if (!selectedVariant) return;
    let index = images.findIndex((img) => img.variantId === selectedVariant.publicId);
    if (index < 0 && isApparel && selectedVariant.colour) {
      const colourIds = new Set(
        variants.filter((v) => v.colour?.trim() === selectedVariant.colour?.trim()).map((v) => v.publicId),
      );
      index = images.findIndex((img) => img.variantId && colourIds.has(img.variantId));
    }
    if (index >= 0) setImageIndex(index);
  }, [selectedVariant, images, variants, isApparel]);

  const showImage = (index: number) => {
    setImageIndex(index);
    const owner = variants.find((v) => v.publicId === images[index]?.variantId);
    if (!owner || !purchasable(owner) || owner.publicId === selectedVariantId) return;
    // A variant photo picks that variant (for clothing: its colour, keeping the size if possible).
    if (useOptionPickers && owner.colour) {
      const next = pickVariant(owner.colour.trim(), selectedSize, 'colour');
      if (next) selectVariant(next.publicId);
    } else {
      selectVariant(owner.publicId);
    }
  };

  const categoryPath: CategoryRef[] = useMemo(() => {
    if (product.breadcrumbs && product.breadcrumbs.length > 0) return product.breadcrumbs;
    return product.category ? [product.category] : [];
  }, [product.breadcrumbs, product.category]);

  const goBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.push('/shop');
  };

  const selectVariant = (id: string) => {
    // Sold-out variants can be selected too, to set up a back-in-stock alert for them.
    const variant = variants.find((v) => v.publicId === id);
    if (!variant) return;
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
              <button
                type="button"
                className="detail-main-zoom"
                onClick={() => setLightboxOpen(true)}
                aria-label={`View ${mainImage.altText || product.name} full size`}
              >
                <img src={mainImage.url} alt={mainImage.altText || product.name} />
              </button>
            ) : (
              <div className="detail-image-fallback" aria-hidden>
                <UtensilsCrossed size={48} strokeWidth={1.2} />
              </div>
            )}
            {sale
              ? <span className="sale detail-sale is-live">{saleBadgeText(sale)}</span>
              : discount > 0 && <span className="sale detail-sale">-{discount}%</span>}
            {product.veg === true && isFood && <span className="detail-badge veg-badge">VEG</span>}
            {product.veg === false && isFood && <span className="detail-badge nonveg-badge">NON-VEG</span>}
          </div>
          {images.length > 1 && (
            <div className="detail-thumbs">
              {images.map((img, i) => (
                <button
                  key={img.publicId || i}
                  type="button"
                  className={`detail-thumb${i === imageIndex ? ' active' : ''}`}
                  onClick={() => showImage(i)}
                  aria-label={`View image ${i + 1}`}
                >
                  <img src={img.url} alt={img.altText || product.name} />
                </button>
              ))}
            </div>
          )}
          <ProductImageLightbox
            images={images}
            index={images[imageIndex] ? imageIndex : 0}
            open={lightboxOpen}
            label={product.name}
            onClose={() => setLightboxOpen(false)}
            onIndexChange={setImageIndex}
          />
        </div>

        <div className="detail-copy">
          <div className="product-type-row">
            {product.productType && (
              <span className="product-type-chip">
                {product.productType === 'APPAREL' ? <Shirt size={12} /> : <BagIcon size={12} />}
                {product.productType}
              </span>
            )}
          </div>
          <p className="eyebrow">{product.brand || 'AUTHENTICALLY BIHARI'}</p>
          <h1>{product.name}</h1>
          {visibleDescription && <p className="detail-sub">{visibleDescription}</p>}

          <div className="detail-meta">
            {product.category && (
              <Link className="detail-meta-link" href={categoryHref(product.category.slug)}>
                {product.category.name}
              </Link>
            )}
            {canPreorder
              ? <span className="badge saffron">Pre-order</span>
              : <span className={`badge ${stockTone(stockStatus)}`}>{stockLabel(stockStatus) || 'Availability'}</span>}
            {product.rating?.average != null && product.rating.count > 0 && (
              <a className="detail-rating" href="#product-reviews-title">
                <Star size={13} fill="#D4A853" stroke="#D4A853" aria-hidden="true" />
                {product.rating.average.toFixed(1)}
                <span>(<b>{product.rating.count}</b> review{product.rating.count === 1 ? '' : 's'})</span>
              </a>
            )}
            {product.veg !== undefined && isFood && (
              <span className="detail-diet">
                <span className={`veg-mark ${product.veg ? 'veg' : 'nonveg'}`} />
                {product.veg ? 'Vegetarian' : 'Non-vegetarian'}
              </span>
            )}
          </div>

          {sale && <ProductSaleBanner sale={sale} />}

          <div className={`detail-price${sale ? ' is-on-sale' : ''}`}>
            <b>{displayPrice ? formatMoney(displayPrice) : '—'}</b>
            {displayCompare && <del>{formatMoney(displayCompare)}</del>}
            {saved ? <span>You save {formatMoney(saved)}</span> : discount > 0 && <span>Save {discount}%</span>}
          </div>

          {variants.length > 0 && (
            <div className="variant-block">
              {useOptionPickers ? (
                <>
                  {colourOptions.length > 0 && (
                    <>
                      <div className="option-label">
                        <b>Colour</b>
                        {selectedColour && <span>{selectedColour}</span>}
                      </div>
                      <div className="pack-options variant-option-row" role="radiogroup" aria-label="Colour">
                        {colourOptions.map((v) => {
                          const colour = v.colour!.trim();
                          const available = colourAvailable(colour);
                          return (
                            <button
                              key={colour}
                              type="button"
                              role="radio"
                              aria-checked={colour === selectedColour}
                              className={`${colour === selectedColour ? 'selected' : ''}${available ? '' : ' is-unavailable'}`}
                              title={available ? colour : `${colour} – out of stock. Select to get a back-in-stock alert`}
                              onClick={() => {
                                const next = pickVariant(colour, selectedSize, 'colour');
                                if (next) selectVariant(next.publicId);
                              }}
                            >
                              {v.colourHex && (
                                <span className="variant-colour-swatch" style={{ backgroundColor: v.colourHex }} aria-hidden="true" />
                              )}
                              <span>{colour}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                  {sizeOptions.length > 0 && (
                    <>
                      <div className="option-label">
                        <b>Size</b>
                        {selectedSize && <span>{selectedSize}</span>}
                      </div>
                      <div className="pack-options variant-option-row" role="radiogroup" aria-label="Size">
                        {sizeOptions.map((size) => {
                          const inColour = sizeAvailable(size);
                          const anywhere = sizeExistsAnywhere(size);
                          return (
                            <button
                              key={size}
                              type="button"
                              role="radio"
                              aria-checked={size === selectedSize}
                              className={`${size === selectedSize ? 'selected' : ''}${inColour ? '' : ' is-unavailable'}`}
                              title={
                                inColour
                                  ? size
                                  : anywhere
                                    ? `${size} – out of stock in ${selectedColour}. Select to get a back-in-stock alert`
                                    : `${size} – out of stock. Select to get a back-in-stock alert`
                              }
                              onClick={() => {
                                const next = pickVariant(selectedColour, size, 'size');
                                if (next) selectVariant(next.publicId);
                              }}
                            >
                              <span>{size}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </>
              ) : (
                <>
                  <div className="option-label"><b>{isFood ? 'Choose pack size' : 'Choose variant'}</b></div>
                  <div className="pack-options" role="radiogroup" aria-label={isFood ? 'Pack size' : 'Variant'}>
                    {variants.map((v) => {
                      const alertSet = !purchasable(v) && Boolean(activeAlertFor(v.publicId));
                      return (
                        <button
                          key={v.publicId}
                          type="button"
                          role="radio"
                          aria-checked={selectedVariant?.publicId === v.publicId}
                          className={`${selectedVariant?.publicId === v.publicId ? 'selected' : ''}${purchasable(v) ? '' : ' is-unavailable'}`}
                          title={purchasable(v) ? undefined : `${v.name || v.sku} – sold out. Select to get a back-in-stock alert`}
                          onClick={() => selectVariant(v.publicId)}
                        >
                          <span>{v.name || v.sku}</span>
                          <small>{purchasable(v) ? formatMoney(v.price) : preorderFor(v) ? 'Pre-order' : alertSet ? 'Alert set' : 'Sold out'}</small>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              {selectedVariant && (
                <div className="variant-details">
                  <span><b>SKU:</b> {selectedVariant.sku || '—'}</span>
                  {selectedVariant.size && <span><b>Size:</b> {selectedVariant.size}</span>}
                  {selectedVariant.colour && <span><b>Colour:</b> {selectedVariant.colour}</span>}
                  {isFood && selectedVariant.netWeightG ? <span><b>Net weight:</b> {selectedVariant.netWeightG} g</span> : null}
                  {selectedVariant.maxQtyPerOrder ? <span><b>Max per order:</b> {selectedVariant.maxQtyPerOrder}</span> : null}
                  <span className={`badge ${stockTone(selectedVariant.stockStatus)}`}>{stockLabel(selectedVariant.stockStatus)}</span>
                </div>
              )}
            </div>
          )}

          <div className={`detail-buy${showNotify ? ' has-notify' : ''}`}>
            {showNotify && variantId ? (
              <NotifyMeButton
                key={variantId}
                variantId={variantId}
                productPath={productPath}
                productName={product.name}
                variantName={variants.length > 1 ? selectedVariant?.name || selectedVariant?.sku : null}
                appearance="detail"
                className="detail-add"
                autoSubscribe={pendingNotifyId === variantId}
                onAutoSubscribeHandled={() => setPendingNotifyId(null)}
              />
            ) : (
            <>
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
              disabled={outOfStock && !canPreorder}
              addClassName="detail-add"
              stepperClassName="detail-stepper"
              addLabel={<><ShoppingBag size={17} /> {canPreorder ? 'Pre-order' : outOfStock ? (preorderLoading ? 'Checking…' : 'Out of stock') : 'Add to cart'}</>}
              ariaLabel={`Add ${product.name} to cart`}
              stepperLabel={`${product.name} in cart`}
            />
            {cartItem && (
              // Already in the cart: the stepper changes the quantity; this fills the
              // row so the updated state is obvious (especially in the mobile sticky bar).
              <Link href="/cart" className="detail-add detail-view-cart">
                <ShoppingBag size={17} aria-hidden="true" />
                View cart
                <small>· {cartItem.quantity} added</small>
              </Link>
            )}
            </>
            )}
            <button
              type="button"
              className={`detail-wishlist${wishlisted ? ' liked' : ''}`}
              onClick={() => void toggle(product.publicId)}
              aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            >
              <Heart size={19} fill={wishlisted ? 'currentColor' : 'none'} />
            </button>
          </div>

          {canPreorder && (
            <div className="detail-preorder-note">
              <p>
                <b>Pre-order</b>
                {preorder?.shipsOn ? <> · Ships around <b>{formatShipsAround(preorder.shipsOn)}</b></> : null}
                {preorderRemaining !== null && <> · {preorderRemaining} left to pre-order</>}
              </p>
              {preorder?.note ? <p className="detail-preorder-extra">{preorder.note}</p> : null}
              {preorderLimitReached && (
                <p className="detail-preorder-limit" role="status">
                  Only {preorderRemaining} unit{preorderRemaining === 1 ? ' is' : 's are'} currently available for pre-order.
                </p>
              )}
            </div>
          )}

          {variantId && (
            <PriceDropAlert
              key={variantId}
              variantId={variantId}
              variantName={variants.length > 1 ? selectedVariant?.name || selectedVariant?.sku : null}
              productName={product.name}
              productPath={productPath}
              currentPrice={displayPrice}
              pending={pendingPriceAlert}
              onPendingHandled={() => setPendingPriceAlert(null)}
            />
          )}

          <ProductDeliveryDetails variantId={variantId} quantity={cartItem?.quantity ?? qty} />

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
                {!isApparel && product.ingredients && (
                  <div className="spec-row"><b>Ingredients</b><span>{product.ingredients}</span></div>
                )}
                {!isApparel && product.allergens && product.allergens.length > 0 && (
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
                {!isApparel && product.storageInstructions && (
                  <div className="spec-row"><b>Storage</b><span>{product.storageInstructions}</span></div>
                )}
                {!isApparel && product.shelfLifeDays ? (
                  <div className="spec-row"><b>Shelf life</b><span>{product.shelfLifeDays} days</span></div>
                ) : null}
                {product.fragile && (
                  <div className="spec-row"><b>Handling</b><span>Fragile — handle with care</span></div>
                )}
                {isApparel && product.apparel?.fabric && (
                  <div className="spec-row"><b>Fabric</b><span>{product.apparel.fabric}</span></div>
                )}
                {isApparel && product.apparel?.fabricComposition && (
                  <div className="spec-row"><b>Fabric Composition</b><span>{product.apparel.fabricComposition}</span></div>
                )}
                {isApparel && product.apparel?.gender && (
                  <div className="spec-row"><b>Gender</b><span>{humanizeEnum(product.apparel.gender)}</span></div>
                )}
                {isApparel && product.apparel?.stitchType && (
                  <div className="spec-row"><b>Stitch Type</b><span>{humanizeEnum(product.apparel.stitchType)}</span></div>
                )}
                {isApparel && product.apparel?.workType && (
                  <div className="spec-row"><b>Work Type</b><span>{product.apparel.workType}</span></div>
                )}
                {isApparel && product.apparel?.setContents && (
                  <div className="spec-row"><b>Set Contents</b><span>{product.apparel.setContents}</span></div>
                )}
                {isApparel && product.apparel?.careInstructions && (
                  <div className="spec-row"><b>Care Instructions</b><span>{product.apparel.careInstructions}</span></div>
                )}
                {isApparel && product.apparel?.sizeChart && (
                  <SizeChart sizeChart={product.apparel.sizeChart} />
                )}
              </div>

              {product.nutrition && isFood && <NutritionSection nutrition={product.nutrition} />}
            </details>
          )}
        </div>
      </section>

      {/* Hidden when empty or failed; "You May Also Like" below stays as the fallback. */}
      <BoughtTogetherSection slug={product.slug} />

      {blogPosts}

      <ProductReviewsSection product={product} />

      <ProductQuestionsSection productId={product.publicId} productSlug={product.slug} productName={product.name} />

      {relatedProducts.length > 0 && (
        <ProductSlider
          id="related-title"
          title="You May Also Like"
          subtitle="More products picked to go with this one."
          products={relatedProducts}
          action={<Link className="text-link" href="/shop">View all</Link>}
        />
      )}

      <RecentlyViewedSection currentSlug={product.slug} />
    </main>
  );
}
