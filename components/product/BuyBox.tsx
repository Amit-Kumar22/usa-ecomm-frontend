'use client';

import React, { useState } from 'react';
import { Heart, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export default function BuyBox({ slug, variantId, packSizes, inStock = true }: { slug: string; variantId?: string | null; name: string; packSizes: string[]; inStock?: boolean }) {
  const { requireAuth } = useAuth();
  const { addItem } = useCart();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [pack, setPack] = useState(packSizes[0] ?? '');

  const addToCart = () => requireAuth(() => { if (variantId) void addItem(variantId, qty); });
  const buyNow = () => requireAuth(() => { if (variantId) void addItem(variantId, qty); router.push('/checkout'); });
  const wishlist = () => requireAuth(() => router.push('/account/wishlist'));

  return (
    <>
      <div className="option-label"><b>Pack size</b><span>{inStock ? 'In stock - Ships in 1-2 days' : 'Out of stock'}</span></div>
      <div className="pack-options">
        {packSizes.map((size) => (
          <button className={pack === size ? 'selected' : ''} key={size} onClick={() => setPack(size)}>{size}</button>
        ))}
      </div>
      <div className="detail-buy">
        <div className="quantity">
          <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity"><Minus size={15} /></button>
          <b>{qty}</b>
          <button onClick={() => setQty((q) => q + 1)} aria-label="Increase quantity"><Plus size={15} /></button>
        </div>
        <button className="detail-add" onClick={addToCart} disabled={!inStock}>Add to cart <Plus size={17} /></button>
        <button className="detail-wishlist" onClick={wishlist} aria-label="Add to wishlist"><Heart size={19} /></button>
      </div>
      <div className="btn-row">
        <button className="btn primary" onClick={buyNow} disabled={!inStock}>Buy Now</button>
      </div>
      <div className="detail-perks">
        <span><Truck size={16} /> Free shipping over $75</span>
        <span><ShieldCheck size={16} /> Secure checkout</span>
      </div>
    </>
  );
}