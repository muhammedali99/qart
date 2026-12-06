import axios, { AxiosError } from 'axios';
import { env } from '@/lib/env';
import { getCartId, tokenStore } from '@/lib/storage';

export const http = axios.create({
  baseURL: `${env.apiUrl}/api`,
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

http.interceptors.request.use((config) => {
  config.headers.set('X-Cart-Id', getCartId());
  const token = tokenStore.get();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

/** Error with a French, user-facing message. */
export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status = 0, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ErrorBody {
  error?: { message?: string; code?: string; details?: unknown };
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (axios.isAxiosError(err)) {
    const e = err as AxiosError<ErrorBody>;
    if (!e.response) {
      return new ApiError('Connexion au serveur impossible. Vérifiez votre connexion internet.', 0, 'NETWORK');
    }
    const body = e.response.data?.error;
    const fallback = e.response.status >= 500 ? 'Le serveur rencontre un problème. Réessayez dans un instant.' : 'Requête invalide.';
    return new ApiError(body?.message || fallback, e.response.status, body?.code, body?.details);
  }
  return new ApiError(err instanceof Error ? err.message : 'Une erreur inattendue est survenue.');
}

/** Unwraps response data and normalises errors. */
export async function request<T>(promise: Promise<{ data: T }>): Promise<T> {
  try {
    const res = await promise;
    return res.data;
  } catch (err) {
    throw toApiError(err);
  }
}
