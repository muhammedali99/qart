import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { cartApi } from '@/api';
import { ApiError, toApiError } from '@/api/client';
import { useToast } from './ToastContext';
import type { Cart, CartLine } from '@/types';

/**
 * Cart state (React Context + useReducer). The server stays the price/stock authority:
 * every action returns the full recomputed cart, which replaces local state.
 * Quantity changes are applied optimistically and rolled back if the server refuses.
 */

interface State {
  cart: Cart | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  drawerOpen: boolean;
  lastAddedSku: string | null;
  pending: Record<string, boolean>;
}

type Action =
  | { type: 'loading' }
  | { type: 'loaded'; cart: Cart }
  | { type: 'error' }
  | { type: 'pending'; sku: string; on: boolean }
  | { type: 'optimistic_qty'; sku: string; quantity: number }
  | { type: 'optimistic_remove'; sku: string }
  | { type: 'drawer'; open: boolean; lastAddedSku?: string | null };

function recompute(cart: Cart, items: CartLine[]): Cart {
  const subtotal = items.reduce((a, l) => a + l.lineTotal, 0);
  return {
    ...cart,
    items,
    subtotal,
    itemCount: items.reduce((a, l) => a + l.quantity, 0),
    amountToFreeShipping: cart.freeShippingThreshold == null ? null : Math.max(0, cart.freeShippingThreshold - subtotal),
  };
}

export function cartReducer(state: State, action: Action): State {
  switch (action.type) {
    case 'loading':
      return { ...state, status: state.cart ? state.status : 'loading' };
    case 'loaded':
      return { ...state, cart: action.cart, status: 'ready' };
    case 'error':
      return { ...state, status: state.cart ? 'ready' : 'error' };
    case 'pending':
      return { ...state, pending: { ...state.pending, [action.sku]: action.on } };
    case 'optimistic_qty': {
      if (!state.cart) return state;
      const items = state.cart.items.map((l) =>
        l.variantSku === action.sku ? { ...l, quantity: action.quantity, lineTotal: l.unitPrice * action.quantity } : l
      );
      return { ...state, cart: recompute(state.cart, items) };
    }
    case 'optimistic_remove': {
      if (!state.cart) return state;
      return { ...state, cart: recompute(state.cart, state.cart.items.filter((l) => l.variantSku !== action.sku)) };
    }
    case 'drawer':
      return { ...state, drawerOpen: action.open, lastAddedSku: action.lastAddedSku ?? (action.open ? state.lastAddedSku : null) };
    default:
      return state;
  }
}

interface CartContextValue {
  cart: Cart | null;
  status: State['status'];
  count: number;
  drawerOpen: boolean;
  lastAddedSku: string | null;
  isPending: (sku: string) => boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  refresh: () => Promise<void>;
  addItem: (input: { productId: string; variantSku: string; quantity: number }, opts?: { openDrawer?: boolean }) => Promise<boolean>;
  updateQuantity: (variantSku: string, quantity: number) => Promise<void>;
  removeItem: (variantSku: string) => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

const initialState: State = { cart: null, status: 'idle', drawerOpen: false, lastAddedSku: null, pending: {} };

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, initialState);
  const toast = useToast();
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  });

  const refresh = useCallback(async () => {
    dispatch({ type: 'loading' });
    try {
      dispatch({ type: 'loaded', cart: await cartApi.get() });
    } catch {
      dispatch({ type: 'error' });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const reportError = useCallback(
    (err: unknown, title = "Le panier n'a pas pu être mis à jour") => {
      const e = toApiError(err);
      toast.error(e.status === 409 ? 'Stock insuffisant' : title, e.message);
    },
    [toast]
  );

  const addItem = useCallback<CartContextValue['addItem']>(
    async (input, opts = {}) => {
      dispatch({ type: 'pending', sku: input.variantSku, on: true });
      try {
        const cart = await cartApi.add(input);
        dispatch({ type: 'loaded', cart });
        if (opts.openDrawer !== false) dispatch({ type: 'drawer', open: true, lastAddedSku: input.variantSku });
        return true;
      } catch (err) {
        reportError(err, "L'article n'a pas pu être ajouté");
        return false;
      } finally {
        dispatch({ type: 'pending', sku: input.variantSku, on: false });
      }
    },
    [reportError]
  );

  const updateQuantity = useCallback<CartContextValue['updateQuantity']>(
    async (sku, quantity) => {
      const previous = stateRef.current.cart;
      dispatch({ type: 'optimistic_qty', sku, quantity });
      dispatch({ type: 'pending', sku, on: true });
      try {
        dispatch({ type: 'loaded', cart: await cartApi.update(sku, quantity) });
      } catch (err) {
        if (previous) dispatch({ type: 'loaded', cart: previous });
        reportError(err);
        if (err instanceof ApiError && err.status === 404) void refresh();
      } finally {
        dispatch({ type: 'pending', sku, on: false });
      }
    },
    [refresh, reportError]
  );

  const removeItem = useCallback<CartContextValue['removeItem']>(
    async (sku) => {
      const previous = stateRef.current.cart;
      dispatch({ type: 'optimistic_remove', sku });
      try {
        dispatch({ type: 'loaded', cart: await cartApi.remove(sku) });
      } catch (err) {
        const e = toApiError(err);
        if (e.status === 404) return void refresh(); // already gone
        if (previous) dispatch({ type: 'loaded', cart: previous });
        reportError(err);
      }
    },
    [refresh, reportError]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      cart: state.cart,
      status: state.status,
      count: state.cart?.itemCount ?? 0,
      drawerOpen: state.drawerOpen,
      lastAddedSku: state.lastAddedSku,
      isPending: (sku) => Boolean(state.pending[sku]),
      openDrawer: () => dispatch({ type: 'drawer', open: true, lastAddedSku: null }),
      closeDrawer: () => dispatch({ type: 'drawer', open: false }),
      refresh,
      addItem,
      updateQuantity,
      removeItem,
    }),
    [state, refresh, addItem, updateQuantity, removeItem]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
