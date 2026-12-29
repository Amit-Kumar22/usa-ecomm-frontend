'use client';

import React from 'react';
import Link from 'next/link';
import { Bell, Heart, ShoppingBag } from 'lucide-react';
import CartQuantityControl from '../cart/CartQuantityControl';
import NotifyMeButton from '../stock-alerts/NotifyMeButton';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import type { ProductSummary } from '../../types/product.types';
import { discountPercent, moneySaved, stockLabel } from '../../lib/catalog';
import { useCurrency } from '../../context/CurrencyContext';
import { useProductSale } from '../../context/SaleContext';
import { saleBadgeText } from '../../lib/sales';
import { usePreorders } from '../../hooks/use-preorders';

export default function ProductCard({
  product,
  addedAt = null,
  available = null,
  showDescription = false,
  showStock = false,
  showViewLink = false,
}: {
  product: ProductSummary;
  addedAt?: string | null;
  available?: boolean | null;
  /** Also show the short description (off by default, as on listings). */
  showDescription?: boolean;
  /** Also show an In stock / Low stock / Out of stock line. */
  showStock?: boolean;
  /** Also show "View product"; the whole card is already the link. */
  showViewLink?: boolean;
}) {
  const discount = discountPercent(product.price, product.compareAtPrice);
  const sale = useProductSale(product.publicId);
  const saved = sale ? moneySaved(product.price, product.compareAtPrice) : null;
  const { isWishlisted, toggle } = useWishlist();
  const { items: cartItems } = useCart();
  const { format: formatMoney } = useCurrency();
  const liked = isWishlisted(product.publicId);
  // Units of this product in the cart, across all its variants. The card's stepper
  // only covers the default variant, so other variants (e.g. a different pack size
  // added on the product page) are shown as "In cart" instead of a plain "Add".
  const productCartItems = cartItems.filter((item) =>
    (item.productId && item.productId === product.publicId)
    || (item.productSlug && item.productSlug === product.slug)
    || (product.defaultVariantId && item.variantId === product.defaultVariantId));
  const inCartQty = productCartItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const defaultInCart = Boolean(product.defaultVariantId)
    && productCartItems.some((item) => item.variantId === product.defaultVariantId);
  const outOfStock = product.stockStatus === 'OUT_OF_STOCK';
  const isUnavailable = available === false;
  // Zero stock is not always final: GET /public/preorders (cached per product) says whether
  // the product takes pre-orders. Only sold-out cards ask; the server still validates the add.
  const { byVariant: preorders, loading: preorderLoading } = usePreorders([product.slug], outOfStock && !isUnavailable);
  const defaultPreorder = product.defaultVariantId ? preorders.get(product.defaultVariantId) : undefined;
  const anyPreorder = Array.from(preorders.values()).some((entry) => entry.available === true);
  const canPreorderHere = outOfStock && !isUnavailable && defaultPreorder?.available === true
    && !(product.productType === 'APPAREL' && (product.variantCount ?? 0) > 1);
  // A pre-order line has no live stock (maxQuantity 0): the pre-order's remaining units cap it.
  const preorderMax = canPreorderHere
    ? (typeof defaultPreorder?.remaining === 'number' && defaultPreorder.remaining > 0 ? defaultPreorder.remaining : 99)
    : undefined;
  const disabledForAdd = (outOfStock && !canPreorderHere) || isUnavailable;
  const tags = Array.isArray(product.tags) ? product.tags : [];
  const badge = tags.find((t) => /best\s*seller|bestseller/i.test(t)) ? 'Bestseller'
    : tags.find((t) => /new/i.test(t)) ? 'New'
    : null;
  const isFood = product.productType === 'FOOD';
  const showClothing = product.productType === 'APPAREL';
  const ratingAvg = product.rating?.average;
  const ratingCount = product.rating?.count ?? 0;
  const hasRating = ratingAvg !== null && ratingAvg !== undefined && ratingCount > 0;
  const colours = (product.colours ?? []).filter((c) => c && (c.name || c.hex));
  const sizes = (product.sizes ?? []).filter(Boolean);
  const variantCount = product.variantCount ?? 0;
  // Clothing with several variants needs a size/colour choice, so the card sends
  // the customer to the product page instead of adding the cheapest variant.
  const needsChoice = showClothing && variantCount > 1;
  const productPath = `/products/${encodeURIComponent(product.slug)}`;
  // Alerts are per variant. With one variant the card can subscribe directly; with
  // several, the customer picks the sold-out option on the product page.
  // Pre-order wins over "Notify me": a single-variant card adds the pre-order directly,
  // and a product with several options sends the customer to choose one.
  const preorderOnProductPage = outOfStock && !isUnavailable && !canPreorderHere && (anyPreorder && (variantCount > 1 || needsChoice));
  const canNotifyHere = outOfStock && !isUnavailable && !canPreorderHere && !preorderOnProductPage && !preorderLoading
    && variantCount <= 1 && Boolean(product.defaultVariantId);
  const notifyOnProductPage = outOfStock && !isUnavailable && !canPreorderHere && !preorderOnProductPage && !canNotifyHere && !preorderLoading;
  const checkingPreorder = outOfStock && !isUnavailable && preorderLoading;
  // Compact "400 g · 4.8 ★ (126)" line: pack size for food, sizes for clothing.
  const sizeText = showClothing && sizes.length > 0
    ? `Size ${sizes.slice(0, 4).join(' / ')}${sizes.length > 4 ? ` +${sizes.length - 4}` : ''}`
    : product.defaultVariantName || '';

  return (
    <article className={`product product-card-template pc${sale ? ' is-on-sale' : ''}`}>
      <Link className="product-link" href={`/products/${encodeURIComponent(product.slug)}`}>
        <div className="product-img">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} loading="lazy" />
          ) : (
            <div className="product-img-fallback" aria-hidden>
              <ShoppingBag size={26} strokeWidth={1.4} />
            </div>
          )}
          <div className="product-badges">
            {sale && <span className="product-badge is-sale">{saleBadgeText(sale)}</span>}
            {badge && <span className={`product-badge ${badge === 'New' ? 'is-new' : ''}`}>{badge}</span>}
            {!sale && !badge && discount > 0 && <span className="sale">-{discount}%</span>}
            {product.veg === true && isFood && <span className="product-badge veg-badge">VEG</span>}
            {product.veg === false && isFood && <span className="product-badge nonveg-badge">NON-VEG</span>}
            {isUnavailable && <span className="product-badge product-unavailable">Unavailable</span>}
          </div>
          <button
            type="button"
            className={`wishlist-float${liked ? ' liked' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void toggle(product.publicId);
            }}
            aria-label={liked ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          >
            <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="product-info">
          <h3>{product.name}</h3>
          {showDescription && product.shortDescription && (
            <p className="product-card-desc">{product.shortDescription}</p>
          )}
          {showStock && stockLabel(product.stockStatus) && (
            <p className={`product-card-stock is-${String(product.stockStatus).toLowerCase().replace(/_/g, '-')}`}>
              {stockLabel(product.stockStatus)}
            </p>
          )}
          {(sizeText || hasRating || colours.length > 1 || (inCartQty > 0 && !defaultInCart)) && (
            <p className="product-card-meta">
              {sizeText && <span>{sizeText}</span>}
              {colours.length > 1 && <span>{colours.length} colours</span>}
              {hasRating && (
                <span
                  className="product-card-rating"
                  aria-label={`Rated ${ratingAvg!.toFixed(1)} out of 5 from ${ratingCount} review${ratingCount === 1 ? '' : 's'}`}
                >
                  {ratingAvg!.toFixed(1)} <i aria-hidden="true">★</i> ({ratingCount})
                </span>
              )}
              {inCartQty > 0 && !defaultInCart && !needsChoice && (
                <span className="product-card-incart">{inCartQty} in cart</span>
              )}
            </p>
          )}
          <div className="product-bottom">
            <div className="product-price">
              <b>{formatMoney(product.price)}</b>
              {discount > 0 && <del>{formatMoney(product.compareAtPrice)}</del>}
            </div>
            {saved && <small className="product-saved">You save {formatMoney(saved)}</small>}
            {checkingPreorder ? (
              <span className="add is-disabled" aria-hidden="true">Checking…</span>
            ) : preorderOnProductPage ? (
              <span className={`add${inCartQty > 0 ? ' is-in-cart' : ''}`} aria-hidden="true">
                {inCartQty > 0 ? `In cart (${inCartQty})` : 'Pre-order'}
              </span>
            ) : canNotifyHere ? (
              <NotifyMeButton
                variantId={product.defaultVariantId as string}
                productPath={productPath}
                productName={product.name}
                variantName={product.defaultVariantName}
                appearance="card"
                className="add"
              />
            ) : notifyOnProductPage ? (
              <span className="add notify-me-btn notify-me-card" aria-hidden="true">
                <Bell size={13} /> Notify me
              </span>
            ) : needsChoice ? (
              <span className={`add${inCartQty > 0 ? ' is-in-cart' : outOfStock ? ' is-disabled' : ''}`} aria-hidden="true">
                {inCartQty > 0 ? `In cart (${inCartQty})` : outOfStock ? 'Sold out' : 'Choose options'}
              </span>
            ) : (
            <CartQuantityControl
              variantId={product.defaultVariantId}
              disabled={disabledForAdd}
              maxQuantity={preorderMax}
              addClassName="add"
              stepperClassName="product-stepper"
              iconSize={13}
              addLabel={<>{canPreorderHere ? 'Pre-order' : 'Add to Cart'}</>}
              ariaLabel={canPreorderHere ? `Pre-order ${product.name}` : `Add ${product.name} to cart`}
              stepperLabel={`${product.name} in cart`}
            />
            )}
          </div>
          {showViewLink && <span className="product-card-view" aria-hidden="true">View product</span>}
          {addedAt && <p className="product-added-at">Added {String(addedAt).slice(0, 10)}</p>}
        </div>
      </Link>
    </article>
  );
}
