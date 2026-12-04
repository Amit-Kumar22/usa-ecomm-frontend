'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ShoppingBag } from 'lucide-react';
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

  return (
    <article className="product">
      <Link className="product-link" href={`/products/${encodeURIComponent(product.slug)}`}>
        <div className="product-img">
          {product.imageUrl ? (
            <img src={product.imageUrl} alt={product.name} loading="lazy" />
          ) : (
            <div className="product-img-fallback" aria-hidden>
              <ShoppingBag size={26} strokeWidth={1.4} />
            </div>
          )}
          {discount > 0 && <span className="sale">-{discount}%</span>}
          {stock && <span className={`stock-chip ${stockTone(product.stockStatus)}`}>{stock}</span>}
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
            <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="product-info">
          <div className="product-meta-row">
            <span className="product-variant">{product.defaultVariantName || ''}</span>
            {product.veg === true && <span className="veg-mark veg" title="Vegetarian" aria-label="Vegetarian" />}
            {product.veg === false && <span className="veg-mark nonveg" title="Non-vegetarian" aria-label="Non-vegetarian" />}
          </div>
          <h3>{product.name}</h3>
          {product.shortDescription && <p>{product.shortDescription}</p>}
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
              addLabel={<><ShoppingBag size={14} /> Add</>}
              ariaLabel={`Add ${product.name} to cart`}
            />
          </div>
          {Array.isArray(product.tags) && product.tags.length > 0 && (
            <div className="product-tags">
              {product.tags.slice(0, 4).map((t) => (
                <span key={t} className="badge">{t}</span>
              ))}
            </div>
          )}
        </div>
      </Link>
    </article>
  );
}
