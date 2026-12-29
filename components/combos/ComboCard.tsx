'use client';

import React from 'react';
import Link from 'next/link';
import { Gift } from 'lucide-react';
import { useCurrency } from '../../context/CurrencyContext';
import { comboCompareAt, comboDiscountLabel, comboHref, comboPurchasable, hasMoney } from '../../lib/combos';
import ComboAddToCart from './ComboAddToCart';
import type { Combo } from '../../types/combo.types';

/**
 * Compact offer card: image (with discount badge), name, combo price with the original
 * struck through, saving, and Add to Cart (− sets + once it is in the cart).
 * Image and name open the combo page.
 */
export default function ComboCard({ combo }: { combo: Combo }) {
  const { format } = useCurrency();
  const href = comboHref(combo.slug);
  const discount = comboDiscountLabel(combo, format);
  const compareAt = comboCompareAt(combo);
  const purchasable = comboPurchasable(combo);
  const fallbackImage = (combo.items ?? []).find((i) => i.imageUrl)?.imageUrl ?? null;
  const image = combo.imageUrl || fallbackImage;

  return (
    <article className={`cmb-card ${purchasable ? '' : 'is-unavailable'}`}>
      <Link href={href} className="cmb-card-media" aria-label={`View ${combo.name}`}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={combo.name} loading="lazy" />
        ) : (
          <span className="cmb-card-empty"><Gift size={26} aria-hidden="true" /></span>
        )}
        {discount && <span className="cmb-card-off">{discount}</span>}
        {!purchasable && <span className="cmb-card-flag">Unavailable</span>}
      </Link>
      <div className="cmb-card-body">
        <h3 title={combo.name}><Link href={href}>{combo.name}</Link></h3>
        <div className="cmb-card-price">
          {hasMoney(combo.comboPrice) && <b>{format(combo.comboPrice)}</b>}
          {compareAt && <del>{format(compareAt)}</del>}
        </div>
        <p className="cmb-card-save">{hasMoney(combo.saving) ? `Save ${format(combo.saving)}` : '\u00a0'}</p>
        <ComboAddToCart combo={combo} compact />
      </div>
    </article>
  );
}
