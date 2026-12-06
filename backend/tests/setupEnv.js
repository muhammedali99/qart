// Runs before each test file: deterministic, offline configuration.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough';
process.env.STRIPE_SECRET_KEY = 'sk_test_dummy_key_for_tests';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret';
process.env.STRIPE_CURRENCY = 'tnd';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.FRONTEND_DIST = ''; // tests opt in with createApp({ frontendDist })
