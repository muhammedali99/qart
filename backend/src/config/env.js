require('dotenv').config({ quiet: true });
const { z } = require('zod');

/**
 * Centralised, validated configuration.
 * The process refuses to start with an invalid configuration instead of failing later at runtime.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI est requis').default('mongodb://127.0.0.1:27017/qart'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET doit contenir au moins 16 caractères').default('dev-only-change-me-please-0123456789'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
  STRIPE_CURRENCY: z.string().toLowerCase().default('tnd'),
  TND_TO_EUR_RATE: z.coerce.number().positive().default(0.29),
  /** Built frontend (Vite dist/) served by the API when the folder exists: one service, one URL. */
  FRONTEND_DIST: z.string().default(require('path').join(__dirname, '..', '..', '..', 'frontend', 'dist')),
  /** Imports the catalogue, test accounts and demo orders at startup when the database is empty. */
  AUTO_SEED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  /** Set by Render to the service's public URL; allowed as a CORS origin. */
  RENDER_EXTERNAL_URL: z.string().optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues.map((i) => ` - ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Configuration invalide :\n${details}`);
}

const env = parsed.data;

if (env.NODE_ENV === 'production' && env.JWT_SECRET.startsWith('dev-only')) {
  throw new Error('JWT_SECRET doit être défini en production.');
}

module.exports = {
  ...env,
  isProd: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  /** Allowed CORS origins (comma separated in CLIENT_URL). */
  clientOrigins: [...env.CLIENT_URL.split(','), env.RENDER_EXTERNAL_URL || ''].map((s) => s.trim()).filter(Boolean),
  stripeEnabled: Boolean(env.STRIPE_SECRET_KEY),
};
