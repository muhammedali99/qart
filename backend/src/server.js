const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');

async function start() {
  await connectDB(env.MONGODB_URI);
  console.log('[db] MongoDB connecté');

  if (env.AUTO_SEED) {
    const mongoose = require('mongoose');
    const db = mongoose.connection.db;
    if ((await db.collection('products').estimatedDocumentCount()) === 0) {
      const { seedDatabase } = require('../scripts/seed');
      const r = await seedDatabase(db);
      console.log(`[seed] Base vide : ${r.products} produits, ${r.users} comptes de test et commandes de démo importés.`);
    }
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[api] QART API sur http://localhost:${env.PORT} (${env.NODE_ENV})`);
    if (!env.stripeEnabled) console.warn('[stripe] STRIPE_SECRET_KEY absente : le paiement est désactivé.');
  });

  const shutdown = (signal) => {
    console.log(`[api] ${signal} reçu, arrêt…`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('[api] Démarrage impossible :', err.message);
  process.exit(1);
});
