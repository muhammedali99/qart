const User = require('../models/User');
const HttpError = require('../utils/HttpError');
const { signToken } = require('../middleware/auth');
const cartService = require('../services/cart.service');

async function afterAuth(req, user) {
  // Bring the anonymous cart along when the customer logs in.
  const sessionId = req.get('x-cart-id');
  if (sessionId) await cartService.mergeSessionIntoUser(sessionId, user._id);
  return { token: signToken(user), user: user.toPublic() };
}

async function register(req, res) {
  const { firstName, lastName, email, password } = req.body;
  if (await User.exists({ email })) {
    throw HttpError.conflict('Un compte existe déjà avec cette adresse e-mail.', { code: 'EMAIL_TAKEN' });
  }
  const user = await User.create({ firstName, lastName, email, passwordHash: await User.hashPassword(password) });
  res.status(201).json(await afterAuth(req, user));
}

async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await user.verifyPassword(password))) {
    throw HttpError.unauthorized('E-mail ou mot de passe incorrect.', { code: 'BAD_CREDENTIALS' });
  }
  res.json(await afterAuth(req, user));
}

async function me(req, res) {
  const user = await User.findById(req.auth.userId);
  if (!user) throw HttpError.unauthorized('Session expirée. Veuillez vous reconnecter.');
  res.json({ user: user.toPublic() });
}

async function updateMe(req, res) {
  const { firstName, lastName, address } = req.body;
  const update = { $set: { firstName, lastName } };
  if (address === null) update.$unset = { address: 1 };
  else if (address) update.$set.address = address;
  const user = await User.findByIdAndUpdate(req.auth.userId, update, { new: true, runValidators: true });
  if (!user) throw HttpError.unauthorized('Session expirée. Veuillez vous reconnecter.');
  res.json({ user: user.toPublic() });
}

module.exports = { register, login, me, updateMe };
