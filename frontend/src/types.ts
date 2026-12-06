/** All money amounts are integers in millimes (1 DT = 1000 millimes). */
export type Millimes = number;

export interface CategoryRef {
  id: string;
  slug: string;
  name: string;
}

export interface Category extends CategoryRef {
  description: string;
  image: string;
  order: number;
  productCount: number;
}

export type Badge = 'PROMO' | 'NOUVEAU' | string;

export interface ProductSummary {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: CategoryRef | null;
  subcategory: string;
  shortDescription: string;
  price: Millimes;
  compareAtPrice: Millimes | null;
  priceVaries: boolean;
  maxDiscountPercent: number;
  image: string;
  badges: Badge[];
  stock: number;
  inStock: boolean;
  variantCount: number;
  defaultVariantSku: string;
  warrantyMonths: number;
  isFeatured: boolean;
}

export interface Variant {
  sku: string;
  label: string;
  options: Record<string, string>;
  price: Millimes;
  compareAtPrice: Millimes | null;
  discountPercent: number;
  stock: number;
  inStock: boolean;
  image: string;
  images: string[];
}

export interface ProductOption {
  name: string;
  values: string[];
}

export interface ProductDetail extends ProductSummary {
  description: string;
  images: string[];
  specs: { label: string; value: string }[];
  tags: string[];
  options: ProductOption[];
  variants: Variant[];
}

export interface ProductList {
  items: ProductSummary[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  category: (CategoryRef & { description: string; image: string }) | null;
  facets: {
    brands: { name: string; count: number }[];
    price: { min: Millimes; max: Millimes };
  };
}

export type SortKey = 'relevance' | 'price_asc' | 'price_desc' | 'newest' | 'name';

export interface ProductQuery {
  category?: string;
  brand?: string[];
  minPrice?: Millimes;
  maxPrice?: Millimes;
  inStock?: boolean;
  promo?: boolean;
  q?: string;
  sort?: SortKey;
  page?: number;
  limit?: number;
}

export type CartLineIssue = 'out_of_stock' | 'insufficient_stock' | 'unavailable' | null;

export interface CartLine {
  productId: string;
  slug?: string;
  name: string;
  brand?: string;
  variantSku: string;
  variantLabel?: string;
  options?: Record<string, string>;
  image?: string;
  unitPrice: Millimes;
  compareAtPrice?: Millimes | null;
  quantity: number;
  lineTotal: Millimes;
  stock: number;
  maxQuantity: number;
  issue: CartLineIssue;
}

export interface Cart {
  id: string | null;
  items: CartLine[];
  itemCount: number;
  subtotal: Millimes;
  vatIncluded: Millimes;
  shippingEstimate: Millimes;
  freeShippingThreshold: Millimes | null;
  amountToFreeShipping: Millimes | null;
  hasIssues: boolean;
  maxQuantityPerLine: number;
  expiresAt: string | null;
}

export interface Banner {
  slug: string;
  title: string;
  subtitle: string;
  image: string;
  ctaLabel: string;
  ctaHref: string;
}

export interface ShippingMethodConfig {
  code: string;
  label: string;
  price: Millimes;
  freeFrom: Millimes | null;
  governorates: 'all' | string[];
}

export interface StoreConfig {
  storeName: string;
  tagline: string;
  currency: string;
  vatRate: number;
  cart: { expiresAfterDays: number; maxQuantityPerLine: number };
  shippingMethods: ShippingMethodConfig[];
  governorates: string[];
  address: { postalCodePattern: string; phonePattern: string };
  orderStatuses: { code: OrderStatus; label: string }[];
  stripeTestCards: { number: string; result: string }[];
  contact: { email: string; phone: string; address: string };
  payment: { enabled: boolean; currency: string; tndToEurRate: number | null };
}

export interface ShippingMethodOption {
  code: string;
  label: string;
  basePrice: Millimes;
  price: Millimes;
  freeFrom: Millimes | null;
  available: boolean;
  governorates: 'all' | string[];
}

export interface ShippingAddress {
  firstName: string;
  lastName: string;
  line1: string;
  city: string;
  governorate: string;
  postalCode: string;
  phone: string;
}

export interface CheckoutPayload {
  email: string;
  shippingAddress: ShippingAddress;
  shippingMethod: string;
}

export interface PaymentIntentResult {
  clientSecret: string;
  orderId: string;
  orderNumber: string;
  accessToken: string;
  subtotal: Millimes;
  shippingTotal: Millimes;
  total: Millimes;
  vatIncluded: Millimes;
  charge: { amount: number; currency: string };
}

export type OrderStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'shipped' | 'delivered';

export interface OrderItem {
  productId: string;
  variantSku: string;
  slug?: string;
  name: string;
  variantLabel?: string;
  image?: string;
  unitPrice: Millimes;
  quantity: number;
  lineTotal: Millimes;
}

export interface Order {
  id: string;
  number: string;
  email: string;
  status: OrderStatus;
  statusLabel: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  shippingMethod: { code: string; label: string; price: Millimes };
  subtotal: Millimes;
  shippingTotal: Millimes;
  total: Millimes;
  vatIncluded: Millimes;
  currency: string;
  charge?: { amount: number; currency: string };
  paidAt?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
  fulfillmentIssues?: string[];
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'customer' | 'admin';
  address?: Partial<Omit<ShippingAddress, 'firstName' | 'lastName'>> | null;
}

export type ProfileAddress = Omit<ShippingAddress, 'firstName' | 'lastName'>;

export interface ProfileUpdate {
  firstName: string;
  lastName: string;
  address?: ProfileAddress | null;
}

export interface AdminStats {
  counts: Partial<Record<OrderStatus, number>>;
  revenue: number;
  paidCount: number;
  averageBasket: number;
}

export interface AuthResponse {
  token: string;
  user: User;
}
