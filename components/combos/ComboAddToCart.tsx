'use client';

import React, { useRef, useState } from 'react';
import { LoaderCircle, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useCurrency } from '../../context/CurrencyContext';
import { clampSets, COMBO_SETS, comboCartErrorMessage, comboPurchasable, comboUnavailableReason, hasMoney, timesMoney } from '../../lib/combos';
import type { Combo } from '../../types/combo.types';

interface Props {
  combo: Combo;
  /** Card mode: "Add to Cart", or − sets + once the combo is in the cart. */
  compact?: boolean;
  /** Called after a 404 so the page can show the ended state. */
  onGone?: () => void;
}

/** Sets stepper + one POST /cart/combos/{comboId}?sets=n through the shared cart. */
export default function ComboAddToCart({ combo, compact = false, onGone }: Props) {
  const { addCombo, removeComboSet, combos } = useCart();
  const { isStaff } = useAuth();
  const { format } = useCurrency();
  const [sets, setSets] = useState<number>(COMBO_SETS.min);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const busyRef = useRef(false);

  const purchasable = comboPurchasable(combo);
  const reason = comboUnavailableReason(combo);
  /** Complete sets in the cart, as the cart API counts them. */
  const inCart = combos.find((c) => c.comboId === combo.comboId)?.sets ?? 0;
  const total = hasMoney(combo.comboPrice) ? timesMoney(combo.comboPrice, sets) : null;

  const change = (next: number) => { setSets(clampSets(next)); setError(''); };

  const add = async () => {
    if (busyRef.current || !purchasable) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    const count = sets;
    try {
      await addCombo(combo.comboId, count);
    } catch (err) {
      setError(comboCartErrorMessage(err, count));
      if ((err as { status?: unknown })?.status === 404) onGone?.();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  /** Card: one set more or less in the cart itself. */
  const changeInCart = async (more: boolean) => {
    if (busyRef.current || (more && !purchasable)) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      if (more) await addCombo(combo.comboId, 1);
      else await removeComboSet(combo);
    } catch (err) {
      setError(more ? comboCartErrorMessage(err, 1) : 'We couldn’t update your cart. Please try again.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  if (compact) {
    return (
      <div className="cmb-buy is-compact">
        {inCart > 0 ? (
          <div className="cmb-mini-row">
            <div className="cmb-mini-stepper is-in-cart" role="group" aria-label={`Sets of ${combo.name} in your cart`} aria-busy={busy}>
              <button type="button" aria-label={inCart === 1 ? 'Remove from cart' : 'Fewer sets'} onClick={() => void changeInCart(false)} disabled={busy}><Minus size={13} /></button>
              <span aria-live="polite" aria-atomic="true">{busy ? <LoaderCircle size={14} className="orders-spinning" aria-label="Updating" /> : inCart}</span>
              <button type="button" aria-label="More sets" onClick={() => void changeInCart(true)} disabled={busy || !purchasable || inCart >= COMBO_SETS.max}><Plus size={13} /></button>
            </div>
          </div>
        ) : purchasable ? (
          <div className="cmb-mini-row">
            <button
              type="button"
              className="btn primary cmb-mini-add"
              onClick={() => void changeInCart(true)}
              disabled={busy || isStaff}
              aria-busy={busy}
              aria-label={busy ? 'Adding to cart' : `Add ${combo.name} to cart`}
              title={isStaff ? 'Staff accounts cannot shop. Sign in with a customer account.' : undefined}
            >
              {busy ? <LoaderCircle size={14} className="orders-spinning" aria-hidden="true" /> : <ShoppingBag size={14} aria-hidden="true" />}
              <span>{busy ? 'Adding…' : 'Add to Cart'}</span>
            </button>
          </div>
        ) : (
          <button type="button" className="btn cmb-mini-add is-disabled" disabled title={reason}>Unavailable</button>
        )}
        {error && <p className="cmb-buy-error" role="alert">{error}</p>}
      </div>
    );
  }

  if (!purchasable) {
    return (
      <div className="cmb-buy">
        <button type="button" className="btn cmb-buy-btn is-disabled" disabled aria-describedby={`cmb-why-${combo.comboId}`}>
          Currently unavailable
        </button>
        <p className="cmb-buy-note" id={`cmb-why-${combo.comboId}`}>{reason}</p>
      </div>
    );
  }

  return (
    <div className="cmb-buy">
      <div className="cmb-sets">
          <span className="cmb-sets-label" id={`cmb-sets-${combo.comboId}`}>Number of sets</span>
          <div className="cmb-stepper" role="group" aria-labelledby={`cmb-sets-${combo.comboId}`}>
            <button type="button" aria-label="Fewer sets" onClick={() => change(sets - 1)} disabled={busy || sets <= COMBO_SETS.min}><Minus size={15} /></button>
            <input
              type="number"
              inputMode="numeric"
              min={COMBO_SETS.min}
              max={COMBO_SETS.max}
              value={sets}
              onChange={(e) => change(Number(e.target.value))}
              aria-label="Number of sets"
              disabled={busy}
            />
            <button type="button" aria-label="More sets" onClick={() => change(sets + 1)} disabled={busy || sets >= COMBO_SETS.max}><Plus size={15} /></button>
          </div>
          <small className="cmb-sets-hint">Up to {COMBO_SETS.max} sets per order</small>
      </div>
      <button
        type="button"
        className="btn primary cmb-buy-btn"
        onClick={() => void add()}
        disabled={busy || isStaff}
        aria-busy={busy}
        title={isStaff ? 'Staff accounts cannot shop. Sign in with a customer account.' : undefined}
      >
        {busy
          ? <><LoaderCircle size={15} className="orders-spinning" aria-hidden="true" /> Adding…</>
          : <><ShoppingBag size={15} aria-hidden="true" /> Add {sets === 1 ? 'combo' : `${sets} sets`} to cart{total ? ` · ${format(total)}` : ''}</>}
      </button>
      {error && <p className="cmb-buy-error" role="alert">{error}</p>}
    </div>
  );
}
