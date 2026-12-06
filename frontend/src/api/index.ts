import { http, request } from './client';
import type {
  AdminStats,
  AuthResponse,
  Banner,
  Cart,
  Category,
  CheckoutPayload,
  Order,
  OrderStatus,
  PaymentIntentResult,
  ProfileUpdate,
  ProductDetail,
  ProductList,
  ProductQuery,
  ProductSummary,
  ShippingMethodOption,
  StoreConfig,
  User,
} from '@/types';

/** Serialises a product query to URL params (arrays as comma-separated values). */
export function productQueryParams(q: ProductQuery): Record<string, string> {
  const params: Record<string, string> = {};
  if (q.category) params.category = q.category;
  if (q.brand?.length) params.brand = q.brand.join(',');
  if (q.minPrice != null) params.minPrice = String(q.minPrice);
  if (q.maxPrice != null) params.maxPrice = String(q.maxPrice);
  if (q.inStock) params.inStock = 'true';
  if (q.promo) params.promo = 'true';
  if (q.q) params.q = q.q;
  if (q.sort && q.sort !== 'relevance') params.sort = q.sort;
  if (q.page && q.page > 1) params.page = String(q.page);
  if (q.limit) params.limit = String(q.limit);
  return params;
}

export const catalogApi = {
  config: () => request<StoreConfig>(http.get('/config')),
  banners: () => request<Banner[]>(http.get('/banners')),
  categories: () => request<Category[]>(http.get('/categories')),
  products: (q: ProductQuery) => request<ProductList>(http.get('/products', { params: productQueryParams(q) })),
  featured: () => request<ProductSummary[]>(http.get('/products/featured')),
  product: (slug: string) => request<ProductDetail>(http.get(`/products/${encodeURIComponent(slug)}`)),
  related: (slug: string) => request<ProductSummary[]>(http.get(`/products/${encodeURIComponent(slug)}/related`)),
};

export const cartApi = {
  get: () => request<Cart>(http.get('/cart')),
  add: (body: { productId: string; variantSku: string; quantity: number }) => request<Cart>(http.post('/cart/items', body)),
  update: (variantSku: string, quantity: number) =>
    request<Cart>(http.patch(`/cart/items/${encodeURIComponent(variantSku)}`, { quantity })),
  remove: (variantSku: string) => request<Cart>(http.delete(`/cart/items/${encodeURIComponent(variantSku)}`)),
  clear: () => request<Cart>(http.delete('/cart')),
};

export const checkoutApi = {
  shippingMethods: (governorate?: string) =>
    request<ShippingMethodOption[]>(http.get('/checkout/shipping-methods', { params: governorate ? { governorate } : {} })),
  createPaymentIntent: (payload: CheckoutPayload) => request<PaymentIntentResult>(http.post('/checkout/payment-intent', payload)),
};

export const orderApi = {
  get: (id: string, token?: string) => request<Order>(http.get(`/orders/${id}`, { params: token ? { token } : {} })),
  mine: () => request<Order[]>(http.get('/orders')),
  adminList: (status?: OrderStatus, q?: string) =>
    request<Order[]>(http.get('/admin/orders', { params: { ...(status ? { status } : {}), ...(q ? { q } : {}) } })),
  adminStats: () => request<AdminStats>(http.get('/admin/stats')),
  adminUpdateStatus: (id: string, status: OrderStatus) => request<Order>(http.patch(`/admin/orders/${id}/status`, { status })),
};

export const authApi = {
  login: (email: string, password: string) => request<AuthResponse>(http.post('/auth/login', { email, password })),
  register: (body: { firstName: string; lastName: string; email: string; password: string }) =>
    request<AuthResponse>(http.post('/auth/register', body)),
  me: () => request<{ user: User }>(http.get('/auth/me')),
  updateMe: (body: ProfileUpdate) => request<{ user: User }>(http.patch('/auth/me', body)),
};
