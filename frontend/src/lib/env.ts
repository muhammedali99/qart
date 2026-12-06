/**
 * The only module that reads Vite's import.meta.env (mocked in Jest by src/test/envMock.ts).
 */
/**
 * Where the API lives. In development: the local API. In a production build without VITE_API_URL:
 * the same origin, because the API also serves the built frontend (single Render service).
 */
const apiUrl =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? (import.meta.env.DEV ? 'http://localhost:4000' : '');
const stripePublishableKey = (import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined) || '';

export const env = {
  apiUrl,
  stripePublishableKey,
  /** Test mode: shows the Stripe test cards helper on the payment step. */
  stripeTestMode: stripePublishableKey.startsWith('pk_test_'),
  isDev: import.meta.env.DEV,
};
