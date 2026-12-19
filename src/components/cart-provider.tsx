"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CatalogItem } from "@/types/domain";

export interface CartEntry {
  item: CatalogItem;
  quantity: number;
}

interface CartContextValue {
  entries: CartEntry[];
  totalCount: number;
  addItem: (item: CatalogItem, quantity?: number) => void;
  updateQuantity: (catalogItemId: number, quantity: number) => void;
  removeItem: (catalogItemId: number) => void;
  clearCart: () => void;
}

const STORAGE_KEY = "erpnicaos_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<CartEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartEntry[];
        if (Array.isArray(parsed)) {
          setEntries(parsed);
        }
      }
    } catch {
      // Ignore invalid localStorage payload
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Ignore storage quota errors
    }
  }, [entries, hydrated]);

  const addItem = useCallback((item: CatalogItem, quantity = 1) => {
    setEntries((prev) => {
      const idx = prev.findIndex((e) => e.item.id === item.id);
      if (idx === -1) {
        return [...prev, { item, quantity }];
      }
      const next = [...prev];
      next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
      return next;
    });
  }, []);

  const updateQuantity = useCallback(
    (catalogItemId: number, quantity: number) => {
      if (quantity <= 0) {
        setEntries((prev) => prev.filter((e) => e.item.id !== catalogItemId));
        return;
      }
      setEntries((prev) =>
        prev.map((e) =>
          e.item.id === catalogItemId ? { ...e, quantity } : e
        )
      );
    },
    []
  );

  const removeItem = useCallback((catalogItemId: number) => {
    setEntries((prev) => prev.filter((e) => e.item.id !== catalogItemId));
  }, []);

  const clearCart = useCallback(() => {
    setEntries([]);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      entries,
      totalCount: entries.reduce((sum, e) => sum + e.quantity, 0),
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
    }),
    [entries, addItem, updateQuantity, removeItem, clearCart]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
