'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Mail,
  MessageCircle,
  PackageCheck,
  Truck,
} from 'lucide-react';
import {
  getPublicPages,
  getPublicStoreInfo,
} from '../../services/public/public-store.service';
import type {
  Money,
  PublicPageSummary,
  PublicStoreInfo,
} from '../../types/store.types';
import { useCurrency } from '../../context/CurrencyContext';
import { useSubscriptionPlans } from '../../hooks/use-subscription-plans';
import { SUBSCRIPTIONS_PATH } from '../../lib/subscriptions';
import { sortPagesBySupportedOrder } from '../../types/page.types';
import './store-footer.css';

interface StoreFooterProps {
  initialPages?: PublicPageSummary[];
  initialStore?: PublicStoreInfo | null;
}

function isZeroMoney(money?: Money | null): boolean {
  if (!money) return false;
  if (typeof money.amountMinor === 'number') return money.amountMinor === 0;
  return Number(money.amount) === 0;
}

function buildWhatsappUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : null;
}

export default function StoreFooter({
  initialPages,
  initialStore,
}: StoreFooterProps) {
  const { format, currency: displayCurrency } = useCurrency();
  const { available: hasSubscriptions } = useSubscriptionPlans();
  const [pages, setPages] = useState<PublicPageSummary[]>(() =>
    Array.isArray(initialPages)
      ? sortPagesBySupportedOrder(initialPages.filter((p) => p.exists === true && p.published === true))
      : [],
  );
  const [store, setStore] = useState<PublicStoreInfo | null>(
    initialStore ?? null,
  );
  const [loading, setLoading] = useState(
    initialPages === undefined || initialStore === undefined,
  );
  const [pagesLoadFailed, setPagesLoadFailed] = useState(false);
  const [storeLoadFailed, setStoreLoadFailed] = useState(false);

  useEffect(() => {
    const shouldFetchPages = initialPages === undefined;
    const shouldFetchStore = initialStore === undefined;
    if (!shouldFetchPages && !shouldFetchStore) return;

    let active = true;

    Promise.allSettled([
      shouldFetchPages ? getPublicPages() : Promise.resolve(initialPages ?? []),
      shouldFetchStore ? getPublicStoreInfo() : Promise.resolve(initialStore ?? {}),
    ])
      .then(([pagesRes, storeRes]) => {
        if (!active) return;
        if (pagesRes.status === 'fulfilled') {
          setPagesLoadFailed(false);
          // Only published pages, in the fixed order About … Contact.
          setPages(sortPagesBySupportedOrder(
            (pagesRes.value || []).filter(
              (p) => p.exists === true && p.published === true,
            ),
          ));
        } else {
          setPagesLoadFailed(true);
        }
        if (storeRes.status === 'fulfilled') {
          setStoreLoadFailed(false);
          setStore(storeRes.value || {});
        } else {
          setStoreLoadFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [initialPages, initialStore]);

  const supportEmail = store?.supportEmail?.trim() || null;
  const supportWhatsapp = store?.supportWhatsapp?.trim() || null;
  const whatsappUrl = buildWhatsappUrl(supportWhatsapp);
  const minOrderFormatted = format(store?.minOrderValue) || null;
  const freeShippingFormatted = format(store?.freeShippingThreshold) || null;
  const hasMinOrder = Boolean(store?.minOrderValue && minOrderFormatted);
  const hasFreeShipping = Boolean(
    store?.freeShippingThreshold && freeShippingFormatted,
  );
  const hasSupportContacts = Boolean(supportEmail || whatsappUrl);
  const hasShoppingInfo = hasMinOrder || hasFreeShipping;
  const currency =
    store?.freeShippingThreshold?.currency?.toUpperCase() ||
    store?.minOrderValue?.currency?.toUpperCase();

  return (
    <footer className="site-footer" aria-label="Website footer">
      <div className="site-footer-inner">
        <div className="site-footer-main">
          <div className="site-footer-brand">
            <Link href="/" className="site-footer-logo" aria-label="SanskarVirasat home">
              <img src="/logo.jpeg" alt="" />
              <strong>SanskarVirasat</strong>
            </Link>
            <p>
              Traditional food from Bihar, made by local kitchens and women&apos;s self-help groups.
            </p>
          </div>

          <nav className="site-footer-shop" aria-labelledby="footer-shop-title">
            <h2 id="footer-shop-title">Shop</h2>
            <ul className="site-footer-links">
              <li><Link href="/shop">All products</Link></li>
              <li><Link href="/shop?q=gift%20box">Gift boxes</Link></li>
              {hasSubscriptions && <li><Link href={SUBSCRIPTIONS_PATH}>Subscription boxes</Link></li>}
              <li><Link href="/blog">Blog &amp; recipes</Link></li>
              <li><Link href="/account/gift-cards">Gift cards</Link></li>
              <li><Link href="/track-order">Track Order</Link></li>
            </ul>
          </nav>

          {/* Published pages */}
          <nav className="site-footer-policies" aria-labelledby="footer-policies-title">
            <h2 id="footer-policies-title">Help &amp; policies</h2>
            {pages.length > 0 ? (
              <ul className="site-footer-links">
                {pages.map((page) => (
                  <li key={page.slug}>
                    <Link href={`/pages/${encodeURIComponent(page.slug)}`}>{page.title}</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="site-footer-note">
                {loading
                  ? 'Loading pages...'
                  : pagesLoadFailed
                    ? 'Published pages could not be loaded.'
                    : 'No published pages are currently available.'}
              </p>
            )}
          </nav>

          {/* Store support and shopping information; the order tracking page links here. */}
          <section id="footer-support" className="site-footer-help" aria-labelledby="footer-help-title">
            <h2 id="footer-help-title">Help</h2>
            {loading && !store ? (
              <p className="site-footer-note">Loading store details...</p>
            ) : (
              <>
                {hasSupportContacts && (
                  <div className="site-footer-group">
                    <h3>Support</h3>
                    {supportEmail && (
                      <a className="site-footer-contact" href={`mailto:${supportEmail}`}>
                        <Mail size={16} aria-hidden="true" />
                        <span>{supportEmail}</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    )}
                    {whatsappUrl && supportWhatsapp && (
                      <a className="site-footer-contact" href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={16} aria-hidden="true" />
                        <span>WhatsApp: {supportWhatsapp}</span>
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}

                {hasShoppingInfo && (
                  <div className="site-footer-group">
                    <h3>Shopping Information</h3>
                    <dl>
                      {hasMinOrder && (
                        <div>
                          <PackageCheck size={16} aria-hidden="true" />
                          <dt>Minimum Order Value</dt>
                          <dd>
                            {minOrderFormatted}
                            {isZeroMoney(store?.minOrderValue) ? ' (No minimum)' : ''}
                          </dd>
                        </div>
                      )}
                      {hasFreeShipping && (
                        <div>
                          <Truck size={16} aria-hidden="true" />
                          <dt>Free Shipping Threshold</dt>
                          <dd>Orders {freeShippingFormatted}+</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                )}

                {!hasSupportContacts && !hasShoppingInfo && (
                  <p className="site-footer-note">
                    {storeLoadFailed
                      ? 'Store information could not be loaded.'
                      : 'Customer support details are currently unavailable.'}
                  </p>
                )}
              </>
            )}
          </section>
        </div>

        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} SanskarVirasat. All rights reserved.</span>
          <span>
            {currency ? `Prices in ${displayCurrency} · ` : ''}
            Ships to all 50 US states
          </span>
        </div>
      </div>
    </footer>
  );
}
