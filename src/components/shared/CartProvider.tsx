'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export interface CartItemDTO {
  itemId: string;
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  sku: string;
  size: string;
  color: string | null;
  image: string | null;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  available: number;
}

export interface CartDTO {
  id: string | null;
  items: CartItemDTO[];
  couponCode: string | null;
  couponError?: string | null;
  subtotal: string;
  discountTotal: string;
  shippingTotal: string;
  taxTotal: string;
  grandTotal: string;
  itemCount: number;
}

const EMPTY: CartDTO = {
  id: null,
  items: [],
  couponCode: null,
  subtotal: '0.00',
  discountTotal: '0.00',
  shippingTotal: '0.00',
  taxTotal: '0.00',
  grandTotal: '0.00',
  itemCount: 0,
};

interface CartContextValue {
  cart: CartDTO;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addItem: (variantId: string, quantity?: number) => Promise<boolean>;
  updateQty: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  applyCoupon: (code: string | null) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartDTO>(EMPTY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/cart', { cache: 'no-store' });
      const json = await res.json();
      if (json?.success && json.data) setCart(json.data);
    } catch {
      // Keep current cart state on transient network failure
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/cart', { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success && json.data) setCart(json.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const mutate = useCallback(async (payload: Record<string, unknown>) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error?.message ?? 'Unable to update bag');
        return false;
      }
      setCart(json.data);
      return true;
    } catch {
      setError('Network error while updating bag');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const addItem = useCallback((variantId: string, quantity = 1) => mutate({ action: 'add', variantId, quantity }), [mutate]);
  const updateQty = useCallback(async (variantId: string, quantity: number) => {
    await mutate({ action: 'update', variantId, quantity });
  }, [mutate]);
  const removeItem = useCallback(async (variantId: string) => {
    await mutate({ action: 'remove', variantId });
  }, [mutate]);
  const applyCoupon = useCallback(async (code: string | null) => {
    await mutate({ action: 'coupon', code });
  }, [mutate]);
  const clearCart = useCallback(async () => {
    await mutate({ action: 'clear' });
  }, [mutate]);

  return (
    <CartContext.Provider value={{ cart, loading, error, refresh, addItem, updateQty, removeItem, applyCoupon, clearCart }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
