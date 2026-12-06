/** Error carrying an HTTP status and a user-facing French message. */
class HttpError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(msg = 'Requête invalide.', opts) { return new HttpError(400, msg, opts); }
  static unauthorized(msg = 'Veuillez vous connecter.', opts) { return new HttpError(401, msg, opts); }
  static forbidden(msg = 'Accès refusé.', opts) { return new HttpError(403, msg, opts); }
  static notFound(msg = 'Ressource introuvable.', opts) { return new HttpError(404, msg, opts); }
  static conflict(msg, opts) { return new HttpError(409, msg, opts); }
  static unavailable(msg, opts) { return new HttpError(503, msg, opts); }
}

module.exports = HttpError;
