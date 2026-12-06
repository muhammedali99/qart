/**
 * Store settings (shipping, governorates, statuses…) — single source of truth shared with the
 * frontend through GET /api/config. Contains no secrets.
 */
const store = require('../../seed-data/store.json');

module.exports = Object.freeze(store);
