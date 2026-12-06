import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { catalogApi, checkoutApi, orderApi } from '@/api';
import type { ProductQuery } from '@/types';

const LONG = 5 * 60 * 1000;

export const queryKeys = {
  config: ['config'] as const,
  banners: ['banners'] as const,
  categories: ['categories'] as const,
  products: (q: ProductQuery) => ['products', q] as const,
  featured: ['products', 'featured'] as const,
  product: (slug: string) => ['product', slug] as const,
  related: (slug: string) => ['product', slug, 'related'] as const,
  shipping: (governorate?: string, subtotal?: number) => ['shipping', governorate, subtotal] as const,
  order: (id: string) => ['order', id] as const,
  myOrders: ['orders', 'mine'] as const,
  adminOrders: (status?: string, q?: string) => ['orders', 'admin', status, q ?? ''] as const,
  adminStats: ['orders', 'admin', 'stats'] as const,
};

export const useStoreConfig = () => useQuery({ queryKey: queryKeys.config, queryFn: catalogApi.config, staleTime: LONG });
export const useBanners = () => useQuery({ queryKey: queryKeys.banners, queryFn: catalogApi.banners, staleTime: LONG });
export const useCategories = () => useQuery({ queryKey: queryKeys.categories, queryFn: catalogApi.categories, staleTime: LONG });
export const useFeatured = () => useQuery({ queryKey: queryKeys.featured, queryFn: catalogApi.featured, staleTime: LONG });

export const useProducts = (q: ProductQuery, enabled = true) =>
  useQuery({
    queryKey: queryKeys.products(q),
    queryFn: () => catalogApi.products(q),
    placeholderData: keepPreviousData, // keeps the grid visible while filters change
    staleTime: 60 * 1000,
    enabled,
  });

export const useProduct = (slug: string) =>
  useQuery({ queryKey: queryKeys.product(slug), queryFn: () => catalogApi.product(slug), staleTime: 30 * 1000 });

export const useRelated = (slug: string) =>
  useQuery({ queryKey: queryKeys.related(slug), queryFn: () => catalogApi.related(slug), staleTime: LONG });

export const useShippingMethods = (governorate: string | undefined, subtotal: number) =>
  useQuery({
    queryKey: queryKeys.shipping(governorate, subtotal),
    queryFn: () => checkoutApi.shippingMethods(governorate),
    placeholderData: keepPreviousData,
  });

export const useMyOrders = (enabled: boolean) =>
  useQuery({ queryKey: queryKeys.myOrders, queryFn: orderApi.mine, enabled });
