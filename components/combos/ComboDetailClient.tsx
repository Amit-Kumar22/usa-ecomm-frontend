'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, CheckCircle2, Gift, Package, RefreshCw, XCircle } from 'lucide-react';
import StoreHeader from '../layout/StoreHeader';
import ComboAddToCart from './ComboAddToCart';
import { useCurrency } from '../../context/CurrencyContext';
import { publicComboService } from '../../services/public/public-combo.service';
import {
  comboCompareAt, comboDiscountLabel, comboPurchasable, comboValidityText, discountTypeText,
  formatComboDate, hasMoney, productHref, timesMoney, unitsInSet,
} from '../../lib/combos';
import { errorMessage, errorStatus } from '../../lib/issues';
import type { Combo } from '../../types/combo.types';

type State =
  | { status: 'loading' }
  | { status: 'ready'; combo: Combo }
  | { status: 'gone' }
  | { status: 'error'; message: string };

interface Props {
  slug: string;
  /** From the server render; null when it could not load (the client then tries). */
  initialCombo: Combo | null;
  initialGone?: boolean;
}

export default function ComboDetailClient({ slug, initialCombo, initialGone = false }: Props) {
  const { format } = useCurrency();
  const [state, setState] = useState<State>(
    initialGone ? { status: 'gone' } : initialCombo ? { status: 'ready', combo: initialCombo } : { status: 'loading' },
  );
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async (quiet = false) => {
    const current = ++seq.current;
    if (!quiet) setState({ status: 'loading' });
    try {
      const combo = await publicComboService.getComboBySlug(slug);
      if (current !== seq.current) return;
      setState({ status: 'ready', combo });
    } catch (err) {
      if (current !== seq.current) return;
      if (errorStatus(err) === 404) { setState({ status: 'gone' }); return; }
      // A background refresh keeps what is on screen; a first load shows the retry.
      if (!quiet) {
        setState({
          status: 'error',
          message: errorStatus(err) === undefined
            ? 'We couldn’t reach the store. Check your connection and try again.'
            : errorMessage(err, 'We couldn’t load this combo. Please try again.'),
        });
      }
    }
  }, [slug]);

  // Today's prices and stock: refresh quietly on mount when the server already sent the combo.
  useEffect(() => {
    if (initialGone) return;
    void load(Boolean(initialCombo));
    return () => { seq.current += 1; };
  }, [load, initialCombo, initialGone]);

  const crumbs = (name?: string) => (
    <nav className="wrap catalog-breadcrumbs" aria-label="Breadcrumb">
      <Link href="/">Home</Link>
      <span className="crumb-sep">/</span>
      <Link href="/combos">Combo offers</Link>
      {name && <><span className="crumb-sep">/</span><span aria-current="page">{name}</span></>}
    </nav>
  );

  if (state.status !== 'ready') {
    return (
      <main className="cmb-detail-page">
        <StoreHeader showSubNav />
        {crumbs()}
        <section className="wrap cmb-detail-body">
          {state.status === 'loading' ? (
            <div className="cmb-detail-grid" aria-busy="true" aria-label="Loading combo">
              <div className="skeleton cmb-detail-skel-media" />
              <div className="cmb-detail-info">
                <div className="skeleton" style={{ height: 12, width: '30%' }} />
                <div className="skeleton" style={{ height: 26, width: '75%' }} />
                <div className="skeleton" style={{ height: 14, width: '90%' }} />
                <div className="skeleton" style={{ height: 30, width: '45%' }} />
                <div className="skeleton" style={{ height: 44, width: '100%' }} />
              </div>
            </div>
          ) : state.status === 'gone' ? (
            <div className="cmb-state">
              <Gift size={30} aria-hidden="true" />
              <h1>This combo offer has ended</h1>
              <p className="muted">It may have expired or is no longer available. Have a look at our other bundles.</p>
              <div className="cmb-state-actions">
                <Link href="/combos" className="btn primary">See combo offers</Link>
                <Link href="/products" className="btn ghost">Shop all products</Link>
              </div>
            </div>
          ) : (
            <div className="cmb-state" role="alert">
              <p className="auth-error">{state.message}</p>
              <button type="button" className="btn ghost" onClick={() => void load()}><RefreshCw size={15} /> Try again</button>
            </div>
          )}
        </section>
      </main>
    );
  }

  const combo = state.combo;
  const items = combo.items ?? [];
  const discount = comboDiscountLabel(combo, format);
  const compareAt = comboCompareAt(combo);
  const purchasable = comboPurchasable(combo);
  const validity = comboValidityText(combo);
  const units = unitsInSet(combo);
  const mainImage = activeImage ?? combo.imageUrl ?? items.find((i) => i.imageUrl)?.imageUrl ?? null;
  const gallery = [combo.imageUrl, ...items.map((i) => i.imageUrl)].filter((u, i, all): u is string => Boolean(u) && all.indexOf(u) === i);

  return (
    <main className="cmb-detail-page">
      <StoreHeader showSubNav />
      {crumbs(combo.name)}
      <section className="wrap cmb-detail-body">
        <div className="cmb-detail-grid">
          <div className="cmb-detail-media">
            <div className="cmb-detail-main-image">
              {mainImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={mainImage} alt={combo.name} />
              ) : (
                <span className="cmb-card-empty"><Gift size={40} aria-hidden="true" /></span>
              )}
              {discount && <span className="cmb-card-off">{discount}</span>}
            </div>
            {gallery.length > 1 && (
              <div className="cmb-detail-thumbs" role="list" aria-label="Images">
                {gallery.map((url) => (
                  <button
                    key={url}
                    type="button"
                    role="listitem"
                    className={url === mainImage ? 'is-active' : ''}
                    onClick={() => setActiveImage(url)}
                    aria-label="Show this image"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="cmb-detail-info">
            <span className="cmb-card-kicker"><Gift size={12} aria-hidden="true" /> Combo offer · {items.length} product{items.length === 1 ? '' : 's'}{units > items.length ? `, ${units} items per set` : ''}</span>
            <h1>{combo.name}</h1>
            <div className="cmb-detail-badges">
              {discount && <span className="badge saffron">{discount}</span>}
              <span className={`badge ${combo.active ? 'green' : 'gray'}`}>{combo.active ? 'Active offer' : 'Not active'}</span>
              <span className={`badge ${purchasable ? 'green' : 'red'}`}>{purchasable ? 'Available' : 'Unavailable'}</span>
            </div>
            {combo.description && <p className="cmb-detail-desc">{combo.description}</p>}

            <div className="cmb-detail-price">
              {hasMoney(combo.comboPrice) && <b>{format(combo.comboPrice)}</b>}
              {compareAt && <del>{format(compareAt)}</del>}
              <small>per set</small>
            </div>
            <dl className="cmb-detail-facts">
              {hasMoney(combo.regularPrice) && <div><dt>Regular price</dt><dd>{format(combo.regularPrice)}</dd></div>}
              {hasMoney(combo.setPrice) && <div><dt>Today’s set price</dt><dd>{format(combo.setPrice)}</dd></div>}
              {hasMoney(combo.comboPrice) && <div><dt>Combo price</dt><dd className="is-strong">{format(combo.comboPrice)}</dd></div>}
              {hasMoney(combo.saving) && <div><dt>You save</dt><dd className="is-save">{format(combo.saving)}</dd></div>}
              {discountTypeText(combo.discountType) && (
                <div><dt>Discount</dt><dd>{discountTypeText(combo.discountType)}{discount ? ` · ${discount}` : ''}</dd></div>
              )}
            </dl>
            {validity && (
              <p className="cmb-detail-validity"><CalendarDays size={14} aria-hidden="true" /> {validity}</p>
            )}

            <ComboAddToCart combo={combo} onGone={() => setState({ status: 'gone' })} />
          </div>
        </div>

        <section className="cmb-items" aria-labelledby="cmb-items-title">
          <h2 id="cmb-items-title">Included in each set</h2>
          {items.length === 0 ? (
            <p className="cmb-state-inline">This combo has no products right now, so it can’t be added to the cart.</p>
          ) : (
            <ul className="cmb-items-list">
              {items.map((item) => {
                const href = productHref(item.productSlug);
                const discounted = hasMoney(item.unitPrice) && hasMoney(item.regularUnitPrice)
                  && (item.regularUnitPrice.amountMinor ?? 0) > (item.unitPrice.amountMinor ?? 0);
                const lineTotal = timesMoney(item.unitPrice, item.quantity || 1);
                const name = item.productName || 'Product';
                return (
                  <li key={item.variantId} className={`cmb-item ${item.available === false ? 'is-out' : ''}`}>
                    <div className="cmb-item-image">
                      {item.imageUrl
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={item.imageUrl} alt={name} loading="lazy" />
                        : <span><Package size={18} aria-hidden="true" /></span>}
                    </div>
                    <div className="cmb-item-main">
                      <h3>{href ? <Link href={href}>{name}</Link> : name}</h3>
                      {item.variantName && <span className="cmb-item-variant">{item.variantName}</span>}
                      <span className={`cmb-item-stock ${item.available === false ? 'is-out' : 'is-in'}`}>
                        {item.available === false
                          ? <><XCircle size={13} aria-hidden="true" /> Out of stock</>
                          : <><CheckCircle2 size={13} aria-hidden="true" /> In stock</>}
                      </span>
                    </div>
                    <div className="cmb-item-qty">× {item.quantity}</div>
                    <div className="cmb-item-price">
                      {hasMoney(item.unitPrice) && <b>{format(item.unitPrice)}<small> each</small></b>}
                      {discounted && <del>{format(item.regularUnitPrice as NonNullable<typeof item.regularUnitPrice>)}</del>}
                      {(item.quantity ?? 1) > 1 && lineTotal && <small className="cmb-item-line">{format(lineTotal)} for {item.quantity}</small>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {formatComboDate(combo.validTo) && (
            <p className="cmb-items-note muted">Combo price applies to complete sets in your cart until {formatComboDate(combo.validTo)}. Savings are shown in your cart and applied at checkout.</p>
          )}
        </section>
      </section>
    </main>
  );
}
