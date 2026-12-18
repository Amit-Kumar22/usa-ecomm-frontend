'use client';

import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

interface CartQuantityControlProps {
  variantId?: string | null;
  quantity?: number;
  maxQuantity?: number | null;
  disabled?: boolean;
  addClassName?: string;
  stepperClassName?: string;
  addLabel?: React.ReactNode;
  iconSize?: number;
  ariaLabel?: string;
  /** Label for the in-cart quantity stepper (the add button uses ariaLabel). */
  stepperLabel?: string;
  onAdded?: () => void;
}

export default function CartQuantityControl({
  variantId,
  quantity = 1,
  maxQuantity,
  disabled = false,
  addClassName = 'add',
  stepperClassName = '',
  addLabel = 'Add to cart',
  iconSize = 16,
  ariaLabel,
  stepperLabel,
  onAdded,
}: CartQuantityControlProps) {
  const { requireAuth } = useAuth();
  const { items, addItem, updateItem, removeItem } = useCart();
  const [busy, setBusy] = useState(false);

  const item = variantId ? items.find((entry) => entry.variantId === variantId) : undefined;
  const max = item?.maxQuantity ?? maxQuantity ?? null;
  const atMax = item ? max != null && item.quantity >= max : false;

  const stop = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleAdd = (e: React.MouseEvent) => {
    stop(e);
    if (!variantId || disabled || busy) return;
    requireAuth(async () => {
      setBusy(true);
      try {
        await addItem(variantId, quantity);
        onAdded?.();
      } catch {
        // CartContext already surfaces the error
      } finally {
        setBusy(false);
      }
    });
  };

  const change = async (next: number) => {
    if (!variantId || busy) return;
    setBusy(true);
    try {
      if (next < 1) await removeItem(variantId);
      else await updateItem(variantId, next);
    } finally {
      setBusy(false);
    }
  };

  if (item) {
    return (
      <div
        className={`qty-stepper ${stepperClassName}`.trim()}
        onClick={stop}
        role="group"
        aria-label={stepperLabel ?? `In cart, quantity ${item.quantity}`}
      >
        <button
          type="button"
          onClick={() => void change(item.quantity - 1)}
          disabled={busy}
          aria-label="Decrease quantity"
        >
          <Minus size={iconSize} />
        </button>
        <b>{item.quantity}</b>
        <button
          type="button"
          onClick={() => void change(item.quantity + 1)}
          disabled={busy || atMax}
          aria-label="Increase quantity"
        >
          <Plus size={iconSize} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={addClassName}
      onClick={handleAdd}
      disabled={disabled || !variantId || busy}
      aria-label={ariaLabel ?? (typeof addLabel === 'string' ? addLabel : 'Add to cart')}
    >
      {addLabel}
    </button>
  );
}
