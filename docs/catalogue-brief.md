# QART — Catalogue & data brief

You are building **QART**, an e-commerce site selling computer products in Tunisia
(exam stack: monorepo, Node.js/Express + MongoDB Atlas/Mongoose backend, React + TypeScript frontend,
Stripe Elements payments, Jest/Supertest + Testing Library tests, Docker + GitHub Actions, Render/Vercel deploy).

This pack gives you the **catalogue data, product images and business rules**. Do not invent
other products, prices or rules: use these files as the single source of truth.

## 1. Where the files go

| In this pack | Copy to | Purpose |
|---|---|---|
| `data/*.json` | `backend/seed-data/` | Seed data (categories, products, users, banners, store settings) |
| `backend-scripts/seed.js` | `backend/scripts/seed.js` | Seed script. Add `"seed": "node scripts/seed.js"` to backend `package.json` |
| `frontend-public/*` | `frontend/public/` | All images (`/images/...`), favicon and logos (`/brand/...`) |
| `data/store.json` | also import in frontend (or expose via `GET /api/config`) | Shipping, governorates, statuses, test cards |

Image paths in the data (e.g. `/images/products/elyssa-air-14/argent-1.webp`) are **relative to the
frontend's public folder**. Render them as-is in `<img src>`. Use `/images/placeholder.webp` as the
`onError` fallback.

Backend packages needed by the seed: `mongoose dotenv bcryptjs`. Check data without a DB: `npm run seed -- --dry-run`.

## 2. Money rules (important)

- **All amounts are integers in millimes** (1 DT = 1000 millimes). `2899000` = 2 899,000 DT.
  Never store floats. Never do price maths in floats.
- Display format: `2 899,000 DT`. Helper (shared or duplicated front/back):
  ```ts
  export const formatTND = (m: number) =>
    (m / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + ' DT';
  ```
- Prices **include 19 % VAT (TTC)**. Show "dont TVA : X" on cart/checkout = `total - Math.round(total / 1.19)`.
- **The server is the price authority.** The client sends only `{ productId, variantSku, quantity }`.
  Cart and order totals are always recomputed from the database.
- `compareAtPrice` (nullable) = old price. When set and greater than `price`, show it struck through + `PROMO` badge.

## 3. Stripe

- Create a PaymentIntent with `currency: 'tnd'` and `amount` = order total **in millimes**
  (TND is a three-decimal currency at Stripe, so millimes are its minor unit).
- For three-decimal currencies keep the last digit at 0: all catalogue prices and shipping fees are
  multiples of 1000, so totals are safe. Still guard with `amount = Math.round(amount / 10) * 10`.
- Make the currency configurable: `STRIPE_CURRENCY=tnd`. Fallback if the Stripe account refuses TND:
  `STRIPE_CURRENCY=eur` + `TND_TO_EUR_RATE` env var, convert server-side, and show the converted amount on the
  payment step.
- Flow: `POST /api/checkout/payment-intent` → creates the Order with status `pending` + PaymentIntent
  (put `orderId` in `metadata`) → returns `clientSecret` → frontend confirms with Stripe Elements →
  webhook `payment_intent.succeeded` sets `paid` and decrements stock; `payment_intent.payment_failed` sets `failed`.
- The webhook route must use `express.raw({ type: 'application/json' })` **before** `express.json()`,
  and verify the signature with `STRIPE_WEBHOOK_SECRET`. Must be idempotent (do nothing if order already `paid`).
- Test cards are listed in `data/store.json` → `stripeTestCards`.

## 4. Data model (Mongoose)

### Category
`slug` (unique), `name`, `description`, `image`, `order` (sort), timestamps.

### Product
| Field | Type | Notes |
|---|---|---|
| `slug` | String, unique, required | URL: `/produit/:slug` |
| `name`, `brand`, `subcategory` | String, required | |
| `category` | ObjectId ref `Category`, required | seed maps `categorySlug` → id |
| `shortDescription`, `description` | String | French copy, keep as is |
| `price` | Number (int, millimes) | = cheapest variant price (for listing & sorting) |
| `compareAtPrice` | Number or null | of the default variant |
| `currency` | String, default `TND` | |
| `stock` | Number (int) | = sum of variant stocks; keep in sync when variant stock changes |
| `image` | String | main image (default variant) |
| `images` | [String] | gallery |
| `specs` | [{ label, value }] | spec table on product page |
| `tags` | [String] | search |
| `badges` | [String] | `PROMO`, `NOUVEAU` |
| `isFeatured`, `isActive` | Boolean | home page / hide product |
| `warrantyMonths` | Number | |
| `options` | [{ name, values: [String] }] | variant selector, e.g. Couleur: [Argent, Bleu nuit] |
| `defaultVariantSku` | String | variant selected on page load |
| `variants` | [Variant] | at least 1. Products without choices have 1 variant labelled `Standard` and `options: {}` |

**Variant** (embedded): `sku` (unique across all products), `label` (e.g. `16 Go / 512 Go SSD · Argent`),
`options` (map option name → value), `price` (int millimes), `compareAtPrice` (int or null),
`stock` (int ≥ 0), `image`, `images`.

Exam fields "nom, description, prix, catégorie, stock, image" map to `name, description, price, category, stock, image`.

### Cart
`user` (optional ObjectId) or `sessionId` (anonymous), `items: [{ product, variantSku, quantity }]`,
`expiresAt` (Date, **now + 7 days**, refreshed on each change, TTL index `expireAfterSeconds: 0`).
Quantity 1–5 per line (`store.cart.maxQuantityPerLine`), never more than variant stock.

### Order
`user` (optional), `email`, `items: [{ product, variantSku, name, variantLabel, image, unitPrice, quantity, lineTotal }]`
(snapshot at purchase time), `shippingAddress { firstName, lastName, line1, city, governorate, postalCode, phone }`,
`shippingMethod { code, label, price }`, `subtotal`, `shippingTotal`, `total`, `vatIncluded`, `currency`,
`stripePaymentIntentId`, `status` (`pending | paid | failed | cancelled | shipped | delivered`), `paidAt`, timestamps.

### User (bonus JWT)
`firstName`, `lastName`, `email` (unique, lowercase), `passwordHash`, `role` (`customer | admin`), `address`.
Seed users (test only) in `data/users.json`: `admin@qart.test / Admin#2026`, `yasmine@qart.test / Client#2026`.

## 5. Business rules

- **Shipping** (`store.json → shippingMethods`): standard 8,000 DT (free from 500,000 DT subtotal),
  express 15,000 DT only for Tunis/Ariana/Ben Arous/La Manouba, pickup 0. Compute server-side.
- **Address form**: governorate = select from the 24 in `store.json`, postal code 4 digits, Tunisian phone
  (`phonePattern`). Error messages in French.
- **Stock**: check on add-to-cart, on quantity change and again when creating the PaymentIntent
  (return 409 with a French message, e.g. "Stock insuffisant pour Souris sans fil Dougga M3 · Sable").
  Decrement only in the webhook, atomically:
  ```js
  Product.updateOne(
    { _id: item.product, variants: { $elemMatch: { sku: item.variantSku, stock: { $gte: item.quantity } } } },
    { $inc: { 'variants.$.stock': -item.quantity, stock: -item.quantity } }
  )
  ```
- Variant with `stock: 0` → show "Rupture de stock", disable "Ajouter au panier". Stock ≤ 3 → "Plus que N en stock".

## 6. API (REST, JSON, prefix `/api`)

| Method | Route | Notes |
|---|---|---|
| GET | `/categories` | sorted by `order` |
| GET | `/products` | query: `category` (slug), `brand`, `minPrice`, `maxPrice` (millimes), `inStock=true`, `q` (text search), `sort` = `price_asc \| price_desc \| newest \| name`, `page`, `limit` (default 12). Returns `{ items, total, page, pages }` |
| GET | `/products/featured` | `isFeatured: true` |
| GET | `/products/:slug` | full product with variants |
| GET | `/config` | content of `store.json` (contains no secrets) |
| GET | `/banners` | content of `banners.json` |
| GET/POST/PATCH/DELETE | `/cart`, `/cart/items`, `/cart/items/:variantSku` | body `{ productId, variantSku, quantity }` |
| POST | `/checkout/payment-intent` | body `{ email, shippingAddress, shippingMethod }` → `{ clientSecret, orderId, total }` |
| POST | `/webhooks/stripe` | raw body |
| GET | `/orders/:id` | confirmation page (and bonus order tracking) |
| POST | `/auth/register`, `/auth/login` | bonus JWT |

## 7. Frontend pages (React + TS, French UI)

- **Accueil**: hero carousel from `banners.json`, 5 category tiles (`category.image`), "Sélection" grid of featured products.
- **Catalogue** `/catalogue` and `/categorie/:slug`: filters (category, brand, price, in stock), sort, search, pagination.
  Product card = image, brand, name, `À partir de` + price if variants have different prices, badges, add-to-cart
  (opens product page when the product has several variants).
- **Produit** `/produit/:slug`: gallery (switches to the selected variant's `images`), option selectors built from
  `options`, find the variant whose `options` match the selection, show its price/stock, specs table, warranty.
- **Panier**, **Paiement** (address form + shipping method + Stripe `PaymentElement`), **Confirmation** `/commande/:id`.
- Use the brand tokens (colours/fonts) from the QART brand kit (`qart-tokens.css`).

## 8. Data for tests

Useful fixtures already in the data:
- Out of stock variants: `magon-pro-14` "32 Go / 1 To SSD", `dougga-m3` "Sable".
- Low stock: `byrsa-vault-hdd` "4 To" (1 left), `hamilcar-g17-pro` (2 left).
- Promo: `elyssa-book-15` (compareAt 2 549,000), `byrsa-velox-nvme` 1 To, `salammbo-c34-ultrawide`.
- Single-variant products: `zama-z5`, `salammbo-v24`, `dougga-hub-7en1`.
- Free shipping threshold: any cart ≥ 500,000 DT.

## 9. Content notes

- All brand names (Elyssa, Hamilcar, Magon, Zama, Utica, Kerkouane, Byrsa, Salammbô, Dougga) are **fictional**,
  inspired by Carthage and Tunisian heritage sites. Product images are original illustrations (no copyright issue).
- Prices are realistic for the Tunisian market at the end of 2026 but are demo values.
