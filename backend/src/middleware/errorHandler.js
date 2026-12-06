const mongoose = require('mongoose');
const HttpError = require('../utils/HttpError');
const env = require('../config/env');

function notFound(req, _res, next) {
  next(HttpError.notFound(`Route introuvable : ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, _next) {
  let status = 500;
  let body = { error: { message: 'Une erreur est survenue. Réessayez dans un instant.' } };

  if (err instanceof HttpError) {
    status = err.status;
    body = { error: { message: err.message, code: err.code, details: err.details } };
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    body = { error: { message: 'Données invalides.', details: Object.values(err.errors).map((e) => ({ path: e.path, message: e.message })) } };
  } else if (err instanceof mongoose.Error.CastError) {
    status = 404;
    body = { error: { message: 'Ressource introuvable.' } };
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    body = { error: { message: 'Corps de requête JSON invalide.' } };
  } else if (err?.code === 11000) {
    status = 409;
    body = { error: { message: 'Cette ressource existe déjà.' } };
  }

  if (status >= 500 && !env.isTest) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  }
  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
