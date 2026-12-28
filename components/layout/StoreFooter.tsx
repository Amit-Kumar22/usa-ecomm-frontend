'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  ChevronDown,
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

type AccordionKey = 'shop' | 'policies' | 'help';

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
  const [openSection, setOpenSection] = useState<AccordionKey | null>('policies');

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

  const toggleSection = (key: AccordionKey) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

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
    <footer className="store-footer" aria-label="Website footer">
      <div className="wrap footer-grid">
        {/* Column 1: Brand */}
        <div className="footer-brand">
          <Link href="/" className="brand" aria-label="Bihar Basket home">
            <img className="brand-mark" src="/logo.jpeg" alt="" />
            <div>
              <strong>Bihari Bazaar</strong>
            </div>
          </Link>
          <p>
            Traditional food from Bihar, made by local kitchens and women&apos;s self-help groups.
          </p>
        </div>

        {/* Column 2: Shop */}
        <div className={`footer-col ${openSection === 'shop' ? 'open' : ''}`}>
          <button
            type="button"
            className="footer-col-toggle"
            aria-expanded={openSection === 'shop'}
            onClick={() => toggleSection('shop')}
          >
            <span>Shop</span>
            <ChevronDown size={15} />
          </button>
          <h4 className="footer-col-heading">Shop</h4>
          <div className="footer-col-body">
            <Link href="/shop">All products</Link>
            <Link href="/shop?q=gift%20box">Gift boxes</Link>
            {hasSubscriptions && <Link href={SUBSCRIPTIONS_PATH}>Subscription boxes</Link>}
            <Link href="/account/gift-cards">Gift cards</Link>
            <Link href="/account/orders">Track my order</Link>
          </div>
        </div>

        {/* Column 3: Published pages */}
        <div className={`footer-col ${openSection === 'policies' ? 'open' : ''}`}>
          <button
            type="button"
            className="footer-col-toggle"
            aria-expanded={openSection === 'policies'}
            onClick={() => toggleSection('policies')}
          >
            <span>Help &amp; policies</span>
            <ChevronDown size={15} />
          </button>
          <h4 className="footer-col-heading">Help &amp; policies</h4>
          <div className="footer-col-body">
            {loading && pages.length === 0 ? (
              <span className="footer-muted-note">Loading pages...</span>
            ) : pages.length > 0 ? (
              pages.map((page) => (
                <Link
                  key={page.slug}
                  href={`/pages/${encodeURIComponent(page.slug)}`}
                >
                  {page.title}
                </Link>
              ))
            ) : (
              <span className="footer-muted-note">
                {pagesLoadFailed
                  ? 'Published pages could not be loaded.'
                  : 'No published pages are currently available.'}
              </span>
            )}
          </div>
        </div>

        {/* Column 4: Store support and shopping information */}
        <div
          id="footer-support"
          className={`footer-col footer-contact ${openSection === 'help' ? 'open' : ''}`}
        >
          <button
            type="button"
            className="footer-col-toggle"
            aria-expanded={openSection === 'help'}
            onClick={() => toggleSection('help')}
          >
            <span>Help</span>
            <ChevronDown size={15} />
          </button>
          <h4 className="footer-col-heading">Help</h4>

          <div className="footer-col-body">
            {loading && !store ? (
              <span className="footer-muted-note">Loading store details...</span>
            ) : (
              <>
                {hasSupportContacts && (
                  <div className="footer-info-group">
                    <span className="footer-sublabel">Support</span>
                    {supportEmail && (
                      <a
                        className="footer-contact-link"
                        href={`mailto:${supportEmail}`}
                      >
                        <Mail size={14} />
                        <span>{supportEmail}</span>
                        <ArrowUpRight size={13} />
                      </a>
                    )}
                    {whatsappUrl && supportWhatsapp && (
                      <a
                        className="footer-contact-link"
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle size={14} />
                        <span>WhatsApp: {supportWhatsapp}</span>
                        <ArrowUpRight size={13} />
                      </a>
                    )}
                  </div>
                )}

                {hasShoppingInfo && (
                  <div className="footer-info-group footer-shopping-info">
                    <span className="footer-sublabel">Shopping Information</span>
                    {hasMinOrder && (
                      <div className="footer-metric-row">
                        <PackageCheck size={14} />
                        <div>
                          <small>Minimum Order Value</small>
                          <b>
                            {minOrderFormatted}
                            {isZeroMoney(store?.minOrderValue)
                              ? ' (No minimum)'
                              : ''}
                          </b>
                        </div>
                      </div>
                    )}
                    {hasFreeShipping && (
                      <div className="footer-metric-row">
                        <Truck size={14} />
                        <div>
                          <small>Free Shipping Threshold</small>
                          <b>Orders {freeShippingFormatted}+</b>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!hasSupportContacts && !hasShoppingInfo && (
                  <span className="footer-muted-note">
                    {storeLoadFailed
                      ? 'Store information could not be loaded.'
                      : 'Customer support details are currently unavailable.'}
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} Bihari Bazaar. All rights reserved.</span>
        <span>
          {currency ? `Prices in ${displayCurrency} · ` : ''}
          Ships to all 50 US states
        </span>
      </div>
    </footer>
  );
}
