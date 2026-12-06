import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { ApiError, http, toApiError } from './client';
import { productQueryParams } from './index';
import { tokenStore } from '@/lib/storage';

function axiosError(status?: number, data?: unknown) {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('fail', 'ERR', config, {}, status ? { status, data, statusText: '', headers: {}, config } : undefined);
}

describe('toApiError', () => {
  test('keeps the French message and code sent by the API', () => {
    const e = toApiError(axiosError(409, { error: { message: 'Stock insuffisant pour Souris · Sable', code: 'INSUFFICIENT_STOCK' } }));
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ status: 409, code: 'INSUFFICIENT_STOCK', message: 'Stock insuffisant pour Souris · Sable' });
  });

  test('network errors get a helpful message', () => {
    expect(toApiError(axiosError()).message).toMatch(/Connexion au serveur impossible/);
  });

  test('5xx without a body gets a generic message', () => {
    expect(toApiError(axiosError(500, '')).message).toMatch(/Le serveur rencontre un problème/);
  });
});

describe('http client', () => {
  test('targets the configured API and sends the cart id and JWT', async () => {
    tokenStore.set('jwt-123');
    let seen: InternalAxiosRequestConfig | undefined;
    http.defaults.adapter = async (config) => {
      seen = config;
      return { data: {}, status: 200, statusText: 'OK', headers: {}, config };
    };
    await http.get('/cart');
    expect(seen?.baseURL).toBe('http://api.test/api');
    expect(seen?.headers.get('X-Cart-Id')).toMatch(/^[0-9a-f-]{36}$/);
    expect(seen?.headers.get('Authorization')).toBe('Bearer jwt-123');
  });
});

describe('productQueryParams', () => {
  test('only sends meaningful parameters', () => {
    expect(productQueryParams({ category: 'ecrans', brand: ['A', 'B'], inStock: false, sort: 'relevance', page: 1, limit: 12 })).toEqual({
      category: 'ecrans',
      brand: 'A,B',
      limit: '12',
    });
  });
});
