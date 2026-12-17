'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag, Star, Utensils, Shirt } from 'lucide-react';
import CartQuantityControl from '../cart/CartQuantityControl';
import { useWishlist } from '../../context/WishlistContext';
import type { ProductSummary } from '../../types/product.types';
import { discountPercent, formatMoney, stockLabel, stockTone } from '../../lib/catalog';

export default function ProductCard({
  product,
  addedAt = null,
  available = null,
}: {
  product: ProductSummary;
  addedAt?: string | null;
  available?: boolean | null;
}) {
  const discount = discountPercent(product.price, product.compareAtPrice);
  const { isWishlisted, toggle } = useWishlist();
  const liked = isWishlisted(product.publicId);
  const outOfStock = product.stockStatus === 'OUT_OF_STOCK';
  const isUnavailable = available === false;
  const disabledForAdd = outOfStock || isUnavailable;
  const stock = stockLabel(product.stockStatus);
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

  return (
    <article className="product product-card-template">
      <Link className="product-link" href={`/products/${encodeURIComponent(product.slug)}`}>
        <div className="product-img">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} loading="lazy" />
          ) : (
            <div className="product-img-fallback" aria-hidden>
              <ShoppingBag size={26} strokeWidth={1.4} />
            </div>
          )}
          {badge && <span className={`product-badge ${badge === 'New' ? 'is-new' : ''}`}>{badge}</span>}
          {!badge && discount > 0 && <span className="sale">-{discount}%</span>}
          {product.veg === true && isFood && <span className="product-badge veg-badge">VEG</span>}
          {product.veg === false && isFood && <span className="product-badge nonveg-badge">NON-VEG</span>}
          {isUnavailable && <span className="product-badge product-unavailable">Unavailable</span>}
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
          {showClothing && colours.length > 0 && (
            <div className="product-colour-swatches" aria-label={`Colours: ${colours.map((c) => c.name || c.hex).join(', ')}`}>
              {colours.slice(0, 3).map((c) => (
                <span
                  key={`${c.name}-${c.hex}`}
                  className="colour-swatch"
                  style={c.hex ? { backgroundColor: c.hex } : undefined}
                  title={c.name || c.hex}
                />
              ))}
              {colours.length > 3 && <span className="colour-swatch-more">+{colours.length - 3}</span>}
            </div>
          )}
        </div>
        <div className="product-info">
          <div className="product-meta-row">
            <span className="product-variant">{product.defaultVariantName || '\u00A0'}</span>
            {product.productType && (
              <span className="product-type-chip">
                {product.productType === 'APPAREL' ? <Shirt size={11} /> : <Utensils size={11} />}
                {product.productType}
              </span>
            )}
            {hasRating && (
              <span className="product-rating" aria-label={`Rated ${ratingAvg!.toFixed(1)} out of 5 from ${ratingCount} review${ratingCount === 1 ? '' : 's'}`}>
                <Star size={11} fill="#D4A853" stroke="#D4A853" />
                <span>{ratingAvg!.toFixed(1)}</span>
                <span>({ratingCount})</span>
              </span>
            )}
          </div>
          <h3>{product.name}</h3>
          {product.shortDescription && (
            <p className="product-short-desc">{product.shortDescription}</p>
          )}
          <div className="product-variant-tags">
            {showClothing && sizes.length > 0 && (
              <span className="size-tag">
                <span className="size-label">Sizes:</span>
                {sizes.slice(0, 4).map((s) => (
                  <span key={s} className="size-pill">{s}</span>
                ))}
                {sizes.length > 4 && <span className="size-pill more">+{sizes.length - 4}</span>}
              </span>
            )}
            {variantCount > 1 && (
              <span className="variant-count">
                {variantCount} variants
              </span>
            )}
          </div>
          <div className="product-bottom">
            <div className="product-price">
              <b>{formatMoney(product.price)}</b>
              {discount > 0 && <del>{formatMoney(product.compareAtPrice)}</del>}
            </div>
            {needsChoice ? (
              <span className={`add${outOfStock ? ' is-disabled' : ''}`} aria-hidden="true">
                {outOfStock ? 'Sold out' : 'Choose options'}
              </span>
            ) : (
            <CartQuantityControl
              variantId={product.defaultVariantId}
              disabled={disabledForAdd}
              addClassName="add"
              stepperClassName="product-stepper"
              iconSize={13}
              addLabel={<>Add to Cart</>}
              ariaLabel={`Add ${product.name} to cart`}
            />
            )}
          </div>
          {stock && <p className="product-stock-status">{stock}</p>}
          {addedAt && <p className="product-added-at">Added {String(addedAt).slice(0, 10)}</p>}
        </div>
      </Link>
    </article>
  );
}
