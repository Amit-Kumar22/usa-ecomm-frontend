'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { cartService } from '../services/cart.service';
import type { Cart, CartItem, Money } from '../types/cart.types';
import { getCartToken, setCartToken, clearCartToken } from '../lib/cartStorage';

interface CartContextValue {
  cart: Cart | null;
  items: CartItem[];
  count: number;
  subtotal: Money | null;
  readyForCheckout: boolean;
  loading: boolean;
  error: string;
  addItem: (variantId: string, quantity?: number) => Promise<void>;
  updateItem: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  clear: () => Promise<void>;
  acceptPrices: () => Promise<void>;
  refresh: () => Promise<void>;
  notify: (msg: string) => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, isStaff } = useAuth();
  const [cart, setCart] = useState<Cart | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const mergedRef = useRef(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);

  const applyCart = useCallback((data: Cart) => {
    setCart(data);
    if (data.cartToken) setCartToken(data.cartToken);
  }, []);

  const fetchCart = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const ct = accessToken ? null : getCartToken();
      const data = await cartService.get(accessToken, ct);
      applyCart(data);
      if (!accessToken && !data.cartToken && getCartToken()) {
        // keep existing token if backend returns null for empty? 
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load cart');
    } finally {
      setLoading(false);
    }
  }, [accessToken, applyCart]);

  // Merge guest cart on login
  useEffect(() => {
    // Admin accounts have no cart.
    if (isStaff) { setCart(null); return; }
    const gt = getCartToken();
    if (accessToken && gt && !mergedRef.current) {
      mergedRef.current = true;
      (async () => {
        setLoading(true);
        setError('');
        try {
          const data = await cartService.merge(gt, accessToken);
          applyCart(data);
          clearCartToken();
          notify('Cart merged successfully.');
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Failed to merge cart');
        } finally {
          setLoading(false);
        }
      })();
    } else if (!accessToken) {
      mergedRef.current = false;
      fetchCart();
    } else {
      fetchCart();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, isStaff]);

  const addItem = useCallback(async (variantId: string, quantity: number = 1) => {
    if (isStaff) throw new Error('Admin accounts cannot shop. Sign in with a customer account.');
    setLoading(true);
    setError('');
    try {
      const ct = accessToken ? null : getCartToken();
      const data = await cartService.addItem({ variantId, quantity }, accessToken, ct);
      applyCart(data);
      notify('Added to cart.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to add to cart';
      setError(msg);
      notify(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [accessToken, applyCart, notify]);

  const updateItem = useCallback(async (variantId: string, quantity: number) => {
    if (quantity < 1) return;
    setLoading(true);
    setError('');
    try {
      const ct = accessToken ? null : getCartToken();
      const data = await cartService.updateItem(variantId, { quantity }, accessToken, ct);
      applyCart(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update cart');
    } finally {
      setLoading(false);
    }
  }, [accessToken, applyCart]);

  const removeItem = useCallback(async (variantId: string) => {
    setLoading(true);
    setError('');
    try {
      const ct = accessToken ? null : getCartToken();
      const data = await cartService.removeItem(variantId, accessToken, ct);
      applyCart(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to remove item');
    } finally {
      setLoading(false);
    }
  }, [accessToken, applyCart]);

  const clear = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const ct = accessToken ? null : getCartToken();
      const data = await cartService.clear(accessToken, ct);
      applyCart(data);
      if (!accessToken) {
        // guest token may be replaced/cleared by backend
        if (data.cartToken) setCartToken(data.cartToken); else clearCartToken();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to clear cart');
    } finally {
      setLoading(false);
    }
  }, [accessToken, applyCart]);

  const acceptPrices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const ct = accessToken ? null : getCartToken();
      const data = await cartService.acceptPrices(accessToken, ct);
      applyCart(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to accept prices');
    } finally {
      setLoading(false);
    }
  }, [accessToken, applyCart]);

  const items = cart?.items ?? [];
  const count = cart?.itemCount ?? 0;
  const subtotal = cart?.subtotal ?? null;
  const readyForCheckout = cart?.readyForCheckout ?? false;

  return (
    <CartContext.Provider
      value={{
        cart,
        items,
        count,
        subtotal,
        readyForCheckout,
        loading,
        error,
        addItem,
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
