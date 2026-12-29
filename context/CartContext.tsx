'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { cartService } from '../services/cart.service';
import type { Cart, CartCombo, CartItem, Money } from '../types/cart.types';
import type { Combo } from '../types/combo.types';
import { getCartToken, setCartToken, clearCartToken } from '../lib/cartStorage';

interface CartContextValue {
  cart: Cart | null;
  items: CartItem[];
  count: number;
  subtotal: Money | null;
  /** Saving from combo offers in the cart (cart.comboDiscount); applied at checkout. */
  comboDiscount: Money | null;
  combos: CartCombo[];
  readyForCheckout: boolean;
  loading: boolean;
  error: string;
  /** The last error for a line, by variantId (e.g. INSUFFICIENT_STOCK on a quantity change). */
  itemErrors: Record<string, string>;
  addItem: (variantId: string, quantity?: number) => Promise<void>;
  /** Adds a whole combo (every item times sets) in one request; rejects with the API error. */
  addCombo: (comboId: string, sets?: number) => Promise<void>;
  /** Takes one set of a combo out of the cart; rejects with the API error. */
  removeComboSet: (combo: Combo) => Promise<void>;
  updateItem: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  clear: () => Promise<void>;
  acceptPrices: () => Promise<void>;
  refresh: () => Promise<void>;
  notify: (msg: string) => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

/** Quantities the cart API accepts (AddCartItemRequest / UpdateCartItemRequest). */
const MIN_QTY = 1;
const MAX_QTY = 99;
const RATE_LIMIT_RETRY_MS = 5000;
/** POST /cart/combos/{comboId}: sets 1-10. */
const MIN_SETS = 1;
const MAX_SETS = 10;

function errorStatus(err: unknown): number | undefined {
  const status = err && typeof err === 'object' ? (err as { status?: unknown }).status : undefined;
  return typeof status === 'number' ? status : undefined;
}

function cartErrorMessage(err: unknown, fallback: string): string {
  const status = errorStatus(err);
  if (status === 429) return 'Too many cart requests. Please wait a few seconds and try again.';
  if (status === undefined && err instanceof TypeError) {
    return 'We could not reach the store. Check your connection and try again.';
  }
  return err instanceof Error && err.message ? err.message : fallback;
}

/** A null or partial response is read as an empty cart instead of breaking the page. */
function normalizeCart(data: unknown): Cart {
  const raw = (data && typeof data === 'object' ? data : {}) as Partial<Cart>;
  const items = Array.isArray(raw.items)
    ? raw.items.filter((item): item is CartItem => Boolean(item && typeof item.variantId === 'string'))
    : [];
  return {
    ...raw,
    items,
    combos: Array.isArray(raw.combos) ? raw.combos.filter(Boolean) : [],
    itemCount: typeof raw.itemCount === 'number' ? raw.itemCount : items.reduce((sum, item) => sum + (item.quantity || 0), 0),
    readyForCheckout: raw.readyForCheckout === true,
  };
}

function clampQty(quantity: number): number {
  return Math.min(MAX_QTY, Math.max(MIN_QTY, Math.floor(quantity)));
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, isStaff, user } = useAuth();
  /** Who the cart belongs to. A refreshed access token keeps the same identity (and cart). */
  const identity = accessToken ? `user:${String(user?.id ?? user?.email ?? '')}` : 'guest';
  const [cart, setCart] = useState<Cart | null>(null);
  /** The latest cart for queued work, which runs after the render that queued it. */
  const cartRef = useRef<Cart | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState('');
  const mergedRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Cart calls run one after another. A guest's first add returns the new cartToken, and
   * the next call must send it; running them in parallel would create a second cart.
   */
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const pendingRef = useRef(0);
  /** Changes when the signed-in user changes: replies for the previous session are dropped. */
  const sessionRef = useRef(0);
  const accessTokenRef = useRef(accessToken);
  accessTokenRef.current = accessToken;
  const fetchInFlightRef = useRef<Promise<void> | null>(null);

  const notify = useCallback((msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    if (retryTimer.current) clearTimeout(retryTimer.current);
  }, []);

  const run = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    pendingRef.current += 1;
    setLoading(true);
    const next = queueRef.current.catch(() => undefined).then(task);
    queueRef.current = next;
    return next.finally(() => {
      pendingRef.current -= 1;
      if (pendingRef.current === 0) setLoading(false);
    });
  }, []);

  /** Guests send their token; signed-in users never do (the API ignores it except for merge). */
  const guestToken = useCallback(() => (accessTokenRef.current ? null : getCartToken()), []);

  const applyCart = useCallback((data: unknown, session: number) => {
    if (session !== sessionRef.current) return;
    const next = normalizeCart(data);
    cartRef.current = next;
    setCart(next);
    // Only guests get a token. Keep the stored one unless the server issues a new one.
    if (next.cartToken && !accessTokenRef.current) setCartToken(next.cartToken);
  }, []);

  const clearItemError = useCallback((variantId: string) => {
    setItemErrors((prev) => {
      if (!(variantId in prev)) return prev;
      const next = { ...prev };
      delete next[variantId];
      return next;
    });
  }, []);

  const fetchCart = useCallback((): Promise<void> => {
    if (fetchInFlightRef.current) return fetchInFlightRef.current;
    const session = sessionRef.current;
    const request = run(async () => {
      setError('');
      try {
        const data = await cartService.get(accessTokenRef.current, guestToken());
        applyCart(data, session);
        if (session === sessionRef.current) setItemErrors({});
      } catch (err: unknown) {
        if (session !== sessionRef.current) return;
        // Keep the cart on screen: a failed read does not mean it is empty.
        setError(cartErrorMessage(err, 'Failed to load cart'));
        if (errorStatus(err) === 429 && !retryTimer.current) {
          retryTimer.current = setTimeout(() => {
            retryTimer.current = null;
            void fetchCart();
          }, RATE_LIMIT_RETRY_MS);
        }
      }
    }).finally(() => {
      fetchInFlightRef.current = null;
    });
    fetchInFlightRef.current = request;
    return request;
  }, [run, applyCart, guestToken]);

  // Load the cart for the current session; on sign-in, retry merging a leftover guest cart.
  useEffect(() => {
    sessionRef.current += 1;
    const session = sessionRef.current;
    fetchInFlightRef.current = null;
    // Never show one session's cart in another.
    cartRef.current = null;
    setCart(null);
    setItemErrors({});
    setError('');
    // Admin accounts have no cart.
    if (isStaff) return;

    const gt = getCartToken();
    const token = accessTokenRef.current;
    if (!token) {
      mergedRef.current = false;
      void fetchCart();
      return;
    }
    if (!gt || mergedRef.current) {
      void fetchCart();
      return;
    }
    // Login, Google sign-in and email verification send the guest token, so the server merges
    // the cart and the token is cleared. A token still here means that merge did not happen
    // (e.g. a restored session): retry it once per sign-in. Merging is safe to repeat.
    mergedRef.current = true;
    void run(async () => {
      try {
        const data = await cartService.merge(gt, token);
        applyCart(data, session);
        clearCartToken();
        if (session === sessionRef.current && normalizeCart(data).items.length > 0) notify('Your saved cart items were added.');
      } catch (err: unknown) {
        if (session !== sessionRef.current) return;
        // Keep the guest token so a later sign-in can try again; show the account's cart.
        setError(cartErrorMessage(err, 'We could not move your guest cart into your account.'));
        try {
          applyCart(await cartService.get(accessTokenRef.current, null), session);
        } catch {
          // The error above is already shown.
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, isStaff]);

  const addItem = useCallback(async (variantId: string, quantity: number = 1) => {
    if (isStaff) throw new Error('Admin accounts cannot shop. Sign in with a customer account.');
    const session = sessionRef.current;
    await run(async () => {
      setError('');
      try {
        // A guest without a valid token gets a new cart; applyCart stores its cartToken.
        const data = await cartService.addItem({ variantId, quantity: clampQty(quantity) }, accessTokenRef.current, guestToken());
        applyCart(data, session);
        clearItemError(variantId);
        notify('Added to cart.');
      } catch (err: unknown) {
        const msg = cartErrorMessage(err, 'Failed to add to cart');
        if (session === sessionRef.current) setError(msg);
        notify(msg);
        throw err;
      }
    });
  }, [isStaff, run, applyCart, notify, guestToken, clearItemError]);

  const addCombo = useCallback(async (comboId: string, sets: number = 1) => {
    if (isStaff) throw new Error('Admin accounts cannot shop. Sign in with a customer account.');
    const session = sessionRef.current;
    const count = Math.min(MAX_SETS, Math.max(MIN_SETS, Math.floor(Number.isFinite(sets) ? sets : 1)));
    await run(async () => {
      setError('');
      // One request adds every item; a guest without a token gets a new cart and applyCart stores it.
      const data = await cartService.addComboToCart(comboId, count, accessTokenRef.current, guestToken());
      applyCart(data, session);
      notify(count === 1 ? 'Combo added to cart.' : `${count} combo sets added to cart.`);
    });
    // Re-read through the usual cart call so the count and lines match the server exactly.
    void fetchCart();
  }, [isStaff, run, applyCart, notify, guestToken, fetchCart]);

  /**
   * The API has no "remove combo" call, so each of its lines goes down by what one set holds. Units the
   * customer added on top of the combo stay. The cart is shown once all lines are done.
   */
  const removeComboSet = useCallback(async (combo: Combo) => {
    const session = sessionRef.current;
    await run(async () => {
      setError('');
      let latest: unknown = null;
      try {
        for (const part of combo.items) {
          const line = cartRef.current?.items.find((item) => item.variantId === part.variantId);
          if (!line) continue;
          const left = line.quantity - part.quantity;
          latest = left >= MIN_QTY
            ? await cartService.updateItem(part.variantId, { quantity: left }, accessTokenRef.current, guestToken())
            : await cartService.removeItem(part.variantId, accessTokenRef.current, guestToken());
          if (session !== sessionRef.current) return;
          clearItemError(part.variantId);
        }
        if (latest) applyCart(latest, session);
      } catch (err: unknown) {
        // Some lines may have changed already: show the cart as the server has it.
        try {
          applyCart(await cartService.get(accessTokenRef.current, guestToken()), session);
        } catch {
          if (latest) applyCart(latest, session);
        }
        throw err;
      }
    });
  }, [run, applyCart, guestToken, clearItemError]);

  const updateItem = useCallback(async (variantId: string, quantity: number) => {
    if (!Number.isFinite(quantity) || quantity < MIN_QTY) return;
    const session = sessionRef.current;
    await run(async () => {
      setError('');
      try {
        const data = await cartService.updateItem(variantId, { quantity: clampQty(quantity) }, accessTokenRef.current, guestToken());
        applyCart(data, session);
        clearItemError(variantId);
      } catch (err: unknown) {
        if (session !== sessionRef.current) return;
        // INSUFFICIENT_STOCK (409) or MAX_QUANTITY_EXCEEDED / PRODUCT_UNAVAILABLE (422): shown on the line.
        const msg = cartErrorMessage(err, 'Failed to update cart');
        setItemErrors((prev) => ({ ...prev, [variantId]: msg }));
        if (errorStatus(err) === 404) {
          // No longer in the cart: show the cart as it is now.
          try {
            applyCart(await cartService.get(accessTokenRef.current, guestToken()), session);
          } catch {
            // The line error above is already shown.
          }
        }
      }
    });
  }, [run, applyCart, guestToken, clearItemError]);

  const removeItem = useCallback(async (variantId: string) => {
    const session = sessionRef.current;
    await run(async () => {
      setError('');
      try {
        const data = await cartService.removeItem(variantId, accessTokenRef.current, guestToken());
        applyCart(data, session);
        clearItemError(variantId);
      } catch (err: unknown) {
        if (session !== sessionRef.current) return;
        if (errorStatus(err) === 404) {
          // Already gone on the server: reload instead of reporting an error.
          try {
            applyCart(await cartService.get(accessTokenRef.current, guestToken()), session);
            clearItemError(variantId);
            return;
          } catch {
            // Fall through to the error below.
          }
        }
        // The line stays on screen: it is only removed when the server confirms.
        setItemErrors((prev) => ({ ...prev, [variantId]: cartErrorMessage(err, 'Failed to remove item') }));
      }
    });
  }, [run, applyCart, guestToken, clearItemError]);

  /** DELETE /api/v1/cart empties the whole cart (guest or signed-in). */
  const clear = useCallback(async () => {
    const session = sessionRef.current;
    await run(async () => {
      setError('');
      try {
        const data = await cartService.clear(accessTokenRef.current, guestToken());
        applyCart(data, session);
        if (session === sessionRef.current) setItemErrors({});
      } catch (err: unknown) {
        if (session === sessionRef.current) setError(cartErrorMessage(err, 'Failed to clear cart'));
      }
    });
  }, [run, applyCart, guestToken]);

  /** POST /api/v1/cart/accept-prices clears the PRICE_CHANGED flags. */
  const acceptPrices = useCallback(async () => {
    const session = sessionRef.current;
    await run(async () => {
      setError('');
      try {
        const data = await cartService.acceptPrices(accessTokenRef.current, guestToken());
        applyCart(data, session);
        notify('Updated prices accepted.');
      } catch (err: unknown) {
        if (session === sessionRef.current) setError(cartErrorMessage(err, 'Failed to accept prices'));
      }
    });
  }, [run, applyCart, notify, guestToken]);

  const items = cart?.items ?? [];
  const count = cart?.itemCount ?? 0;
  const subtotal = cart?.subtotal ?? null;
  const comboDiscount = cart?.comboDiscount ?? null;
  const combos = cart?.combos ?? [];
  const readyForCheckout = cart?.readyForCheckout ?? false;

  return (
    <CartContext.Provider
      value={{
        cart,
        items,
        count,
        subtotal,
        comboDiscount,
        combos,
        readyForCheckout,
        loading,
        error,
        itemErrors,
        addItem,
        addCombo,
        removeComboSet,
        updateItem,
        removeItem,
        clear,
        acceptPrices,
        refresh: fetchCart,
        notify,
      }}
    >
      {children}
      {toast && (
        <div className="auth-success cart-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
