const { z } = require('zod');
const store = require('../config/store');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identifiant invalide.');
const sku = z.string().trim().min(3, 'Référence (SKU) invalide.').max(80);

const maxQty = store.cart.maxQuantityPerLine;

const productQuery = z.object({
  category: z.string().trim().max(60).optional(),
  brand: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((v) => (v == null ? [] : (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim()).filter(Boolean))),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  inStock: z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  promo: z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  q: z.string().trim().max(120).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'newest', 'name', 'relevance']).optional().default('relevance'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(48).optional().default(12),
});

const addItem = z.object({
  productId: objectId,
  variantSku: sku,
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantité invalide.' })
    .int('La quantité doit être un nombre entier.')
    .min(1, 'La quantité minimale est 1.')
    .max(maxQty, `Maximum ${maxQty} exemplaires par article.`)
    .default(1),
});

const updateItem = z.object({
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantité invalide.' })
    .int('La quantité doit être un nombre entier.')
    .min(1, 'La quantité minimale est 1.')
    .max(maxQty, `Maximum ${maxQty} exemplaires par article.`),
});

const postalCode = new RegExp(store.address.postalCodePattern);
const phone = new RegExp(store.address.phonePattern);

const shippingAddress = z.object({
  firstName: z.string().trim().min(2, 'Prénom trop court.').max(60),
  lastName: z.string().trim().min(2, 'Nom trop court.').max(60),
  line1: z.string().trim().min(5, 'Adresse trop courte.').max(160),
  city: z.string().trim().min(2, 'Ville requise.').max(80),
  governorate: z.enum(store.governorates, { errorMap: () => ({ message: 'Choisissez un gouvernorat.' }) }),
  postalCode: z.string().trim().regex(postalCode, 'Le code postal doit contenir 4 chiffres.'),
  phone: z
    .string()
    .trim()
    .transform((s) => s.replace(/[\s.-]/g, '').replace(/^\+216/, '+216 '))
    .refine((s) => phone.test(s), 'Numéro de téléphone tunisien invalide (8 chiffres).'),
});

const paymentIntent = z.object({
  email: z.string().trim().toLowerCase().email('Adresse e-mail invalide.'),
  shippingAddress,
  shippingMethod: z.enum(store.shippingMethods.map((m) => m.code), {
    errorMap: () => ({ message: 'Mode de livraison invalide.' }),
  }),
});

const register = z.object({
  firstName: z.string().trim().min(2, 'Prénom trop court.').max(60),
  lastName: z.string().trim().min(2, 'Nom trop court.').max(60),
  email: z.string().trim().toLowerCase().email('Adresse e-mail invalide.'),
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères.')
    .max(128)
    .regex(/[A-Za-z]/, 'Le mot de passe doit contenir une lettre.')
    .regex(/\d/, 'Le mot de passe doit contenir un chiffre.'),
});

const login = z.object({
  email: z.string().trim().toLowerCase().email('Adresse e-mail invalide.'),
  password: z.string().min(1, 'Mot de passe requis.'),
});

const orderAccess = z.object({ token: z.string().regex(/^[a-f\d]{48}$/i).optional() });

/** PATCH /auth/me — names and the default delivery address (null removes it). */
const updateProfile = z.object({
  firstName: z.string().trim().min(2, 'Prénom trop court.').max(60),
  lastName: z.string().trim().min(2, 'Nom trop court.').max(60),
  address: shippingAddress.omit({ firstName: true, lastName: true }).nullable().optional(),
});

const adminOrderQuery = z.object({
  status: z.enum(['pending', 'paid', 'failed', 'cancelled', 'shipped', 'delivered']).optional(),
  q: z.string().trim().max(80).optional(),
});

module.exports = { objectId, productQuery, addItem, updateItem, shippingAddress, paymentIntent, register, login, orderAccess, updateProfile, adminOrderQuery };
