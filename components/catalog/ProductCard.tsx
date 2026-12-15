'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import CartQuantityControl from '../cart/CartQuantityControl';
import { useWishlist } from '../../context/WishlistContext';
import type { ProductSummary } from '../../types/product.types';
import { discountPercent, formatMoney, stockLabel, stockTone } from '../../lib/catalog';

export default function ProductCard({ product }: { product: ProductSummary }) {
  const discount = discountPercent(product.price, product.compareAtPrice);
  const { isWishlisted, toggle } = useWishlist();
  const liked = isWishlisted(product.publicId);
  const outOfStock = product.stockStatus === 'OUT_OF_STOCK';
  const stock = stockLabel(product.stockStatus);
  const tags = Array.isArray(product.tags) ? product.tags : [];
  const badge = tags.find((t) => /best\s*seller|bestseller/i.test(t)) ? 'Bestseller'
    : tags.find((t) => /new/i.test(t)) ? 'New'
    : null;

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
          <div className="product-meta-row">
            <span className="product-variant">{product.defaultVariantName || '\u00A0'}</span>
            <span className="product-rating" aria-label="Rating 4.8 out of 5">
              <Star size={11} fill="#D4A853" stroke="#D4A853" />
              <span>4.8</span>
            </span>
          </div>
          <div className="product-bottom">
            <div className="product-price">
              <b>{formatMoney(product.price)}</b>
              {product.compareAtPrice && <del>{formatMoney(product.compareAtPrice)}</del>}
            </div>
            <CartQuantityControl
              variantId={product.defaultVariantId}
              disabled={outOfStock}
              addClassName="add"
              stepperClassName="product-stepper"
              iconSize={13}
              addLabel={<>Add to Cart</>}
              ariaLabel={`Add ${product.name} to cart`}
            />
          </div>
          {outOfStock && stock && <p className="product-stock-note">{stock}</p>}
        </div>
      </Link>
    </article>
  );
}
