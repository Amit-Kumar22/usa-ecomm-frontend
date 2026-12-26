'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, MapPin, MapPinPlus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { addressService } from '../../services/address.service';
import { addressTypeLabel, sortAddressesDefaultFirst } from '../../lib/address';
import type { Address } from '../../types/address.types';
import DeliveryEstimate from './DeliveryEstimate';

type LoadState = { status: 'idle' | 'loading' | 'ready' | 'error'; address: Address | null };

function addressLine(a: Address): string {
  const cityLine = [a.city, [a.state, a.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return [a.line1, a.line2, cityLine].filter((x) => x && String(x).trim()).join(', ');
}

/**
 * "Delivery details" on the product page: the signed-in shopper's default saved address, read from the
 * same /me/addresses API as the account Addresses page and checkout (so changes there show up here).
 */
export default function ProductDeliveryDetails({
  variantId = null,
  quantity = 1,
}: {
  /** The selected variant; the estimate is for this variant only. */
  variantId?: string | null;
  /** The quantity being bought (the cart quantity once it is in the cart). */
  quantity?: number;
}) {
  const { accessToken, isAuthenticated, loading: authLoading, openAuthModal } = useAuth();
  const [state, setState] = useState<LoadState>({ status: 'idle', address: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!accessToken) {
      setState({ status: 'idle', address: null });
      return;
    }
    const controller = new AbortController();
    setState((s) => ({ status: 'loading', address: s.address }));
    addressService
      .list(accessToken, controller.signal)
      .then((list) => setState({ status: 'ready', address: sortAddressesDefaultFirst(list)[0] ?? null }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error', address: null });
      });
    return () => controller.abort();
  }, [accessToken, attempt]);

  let row: React.ReactNode;
  if (authLoading || (accessToken && state.status === 'loading')) {
    row = (
      <div className="pdp-delivery-row" aria-busy="true">
        <span className="pdp-delivery-icon"><MapPin size={18} /></span>
        <span className="pdp-delivery-body">
          <span className="pdp-delivery-skeleton" />
          <span className="pdp-delivery-skeleton short" />
        </span>
      </div>
    );
  } else if (!isAuthenticated || !accessToken) {
    row = (
      <button type="button" className="pdp-delivery-row is-action" onClick={() => openAuthModal()}>
        <span className="pdp-delivery-icon"><MapPin size={18} /></span>
        <span className="pdp-delivery-body">
          <strong>Sign in to see your delivery address</strong>
          <small>Your saved addresses appear here.</small>
        </span>
        <span className="pdp-delivery-trail">Sign in <ChevronRight size={17} /></span>
      </button>
    );
  } else if (state.status === 'error') {
    row = (
      <button type="button" className="pdp-delivery-row is-action" onClick={() => setAttempt((n) => n + 1)}>
        <span className="pdp-delivery-icon"><MapPin size={18} /></span>
        <span className="pdp-delivery-body">
          <strong>Could not load your address</strong>
          <small>Click to try again.</small>
        </span>
        <span className="pdp-delivery-trail">Retry <ChevronRight size={17} /></span>
      </button>
    );
  } else if (!state.address) {
    row = (
      <Link href="/account/addresses" className="pdp-delivery-row is-action">
        <span className="pdp-delivery-icon"><MapPinPlus size={18} /></span>
        <span className="pdp-delivery-body">
          <strong>No delivery address saved</strong>
          <small>Add an address to see where this will be delivered.</small>
        </span>
        <span className="pdp-delivery-trail">Add <ChevronRight size={17} /></span>
      </Link>
    );
  } else {
    const a = state.address;
    const where = [a.fullName, a.zip].filter(Boolean).join(', ') || 'Delivery address';
    row = (
      <Link href="/account/addresses" className="pdp-delivery-row is-action" aria-label={`Deliver to ${where}. Change address`}>
        <span className="pdp-delivery-icon"><MapPin size={18} /></span>
        <span className="pdp-delivery-body">
          <span className="pdp-delivery-name">
            <strong>{where}</strong>
            <em>{addressTypeLabel(a.addressType)}</em>
          </span>
          <small>{addressLine(a)}</small>
        </span>
        <span className="pdp-delivery-trail">Change <ChevronRight size={17} /></span>
      </Link>
    );
  }

  return (
    <section className="pdp-delivery" aria-labelledby="pdp-delivery-title">
      <h2 id="pdp-delivery-title">Delivery details</h2>
      <div className="pdp-delivery-card">
        {row}
        <DeliveryEstimate
          variantId={variantId}
          quantity={quantity}
          defaultAddress={state.status === 'ready' ? state.address : null}
          addressPending={authLoading || (Boolean(accessToken) && (state.status === 'loading' || state.status === 'idle'))}
        />
      </div>
    </section>
  );
}
