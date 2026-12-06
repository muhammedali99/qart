/** Thin, failure-tolerant wrapper around localStorage (private mode, quotas…). */

const KEYS = {
  cartId: 'qart.cartId',
  token: 'qart.token',
  orders: 'qart.orders',
  checkout: 'qart.checkout',
} as const;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the app keeps working for this session */
  }
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Anonymous cart identifier, sent to the API in the X-Cart-Id header. */
export function getCartId(): string {
  let id = read(KEYS.cartId);
  if (!id) {
    id = uuid();
    write(KEYS.cartId, id);
  }
  return id;
}

export function resetCartId(): string {
  const id = uuid();
  write(KEYS.cartId, id);
  return id;
}

export const tokenStore = {
  get: () => read(KEYS.token),
  set: (token: string | null) => write(KEYS.token, token),
};

export interface SavedOrder {
  id: string;
  number: string;
  token: string;
  createdAt: string;
}

/** Orders placed on this device, so guests can come back to their order page. */
export const orderStore = {
  list(): SavedOrder[] {
    try {
      return JSON.parse(read(KEYS.orders) || '[]') as SavedOrder[];
    } catch {
      return [];
    }
  },
  save(order: SavedOrder) {
    const rest = orderStore.list().filter((o) => o.id !== order.id);
    write(KEYS.orders, JSON.stringify([order, ...rest].slice(0, 20)));
  },
  tokenFor(id: string) {
    return orderStore.list().find((o) => o.id === id)?.token;
  },
};

/** Checkout form draft (session only) so a page refresh doesn't lose the address. */
export const checkoutDraft = {
  get<T>(): T | null {
    try {
      const raw = window.sessionStorage.getItem(KEYS.checkout);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  set(value: unknown) {
    try {
      window.sessionStorage.setItem(KEYS.checkout, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      window.sessionStorage.removeItem(KEYS.checkout);
    } catch {
      /* ignore */
    }
  },
};
