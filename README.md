# QART — Le port de la tech

Plateforme e-commerce de matériel informatique pour la Tunisie : catalogue, panier, paiement Stripe (mode test) et suivi de commande.

**Stack :** React 19 + TypeScript (Vite) · Node.js / Express 5 · MongoDB (Mongoose) · Stripe Payment Element · Jest / Supertest / Testing Library · Docker · GitHub Actions · Render + Vercel.

### Démo en ligne

**https://qart-a8l8.onrender.com**

| Compte | Identifiants | Accès |
|---|---|---|
| Administrateur | `admin@qart.test` / `Admin#2026` | back-office (expédier / livrer, chiffre d'affaires) |
| Cliente | `yasmine@qart.test` / `Client#2026` | historique de commandes, profil, adresse |

- Paiement en mode test : carte `4242 4242 4242 4242`, date future, CVC quelconque (autres cartes de test affichées sur la page de paiement). Le compte Stripe étant hors de Tunisie, le total en dinars est débité en euros (`STRIPE_CURRENCY=eur`, montant converti affiché).
- Hébergement gratuit Render : après 15 min sans visite, le premier chargement prend environ une minute.

---

## Sommaire

1. [Fonctionnalités](#fonctionnalités)
2. [Architecture](#architecture)
3. [Choix techniques](#choix-techniques)
4. [Installation locale](#installation-locale)
5. [Paiement Stripe en local](#paiement-stripe-en-local)
6. [Tests](#tests)
7. [Docker](#docker)
8. [CI/CD et déploiement](#cicd-et-déploiement)
9. [API REST](#api-rest)
10. [Comptes et données de test](#comptes-et-données-de-test)

---

## Fonctionnalités

| Parcours | Détails |
|---|---|
| **Accueil** | Carrousel de bannières, engagements (livraison, paiement, garantie), rayons, sélection, promotions |
| **Catalogue** | Filtres par catégorie, marque, prix, disponibilité et promo, synchronisés dans l'URL (lien partageable, bouton retour) ; tri ; pagination ; recherche insensible aux accents (« ecran » trouve « Écran ») avec suggestions instantanées |
| **Produit** | Galerie par variante, sélecteur d'options qui gère les combinaisons inexistantes, stock (« Plus que N en stock », « Rupture de stock »), fiche technique, produits similaires, barre d'achat fixe sur mobile |
| **Panier** | Mini-panier latéral, quantités 1–5 bornées par le stock, mises à jour optimistes avec retour arrière en cas de refus, progression vers la livraison offerte, ligne « dont TVA » |
| **Paiement** | Adresse validée (24 gouvernorats, code postal à 4 chiffres, téléphone tunisien), modes de livraison calculés côté serveur (express réservé au Grand Tunis), Stripe Payment Element aux couleurs de la marque, 3-D Secure |
| **Confirmation** | Attente de la confirmation du webhook, chronologie de la commande, récapitulatif |
| **Bonus** | Décrémentation atomique du stock après paiement, comptes JWT avec fusion du panier invité à la connexion, « Mes commandes », back-office (expédier / livrer) |

L'interface suit la **charte graphique QART** : palette Pourpre de Tyr / Sable / Or de Byrsa, typographies Syne, IBM Plex Sans et IBM Plex Mono (prix et caractéristiques), frise mosaïque, chargement en « couronne des cales », icônes au trait de 1,8 px, zones tactiles ≥ 44 px.

## Architecture

```
.
├── backend/                 API REST Node.js / Express
│   ├── src/
│   │   ├── config/          env (validé avec zod), connexion MongoDB, règles boutique
│   │   ├── models/          Category, Product (+ variantes), Cart (TTL), Order, User
│   │   ├── validation/      schémas zod des requêtes (messages en français)
│   │   ├── middleware/      auth JWT, identité du panier, validation, erreurs
│   │   ├── services/        logique métier : panier, livraison, checkout, commandes, Stripe
│   │   ├── controllers/     couche HTTP mince
│   │   ├── routes/          déclaration des routes /api
│   │   ├── app.js           application Express (testable, sans listen)
│   │   └── server.js        démarrage + arrêt propre
│   ├── scripts/seed.js      import du catalogue, comptes de test et commandes de démo (seed-orders.js)
│   ├── seed-data/           catalogue (25 produits, 47 variantes), bannières, store.json
│   └── tests/               Jest + Supertest + MongoDB en mémoire
├── frontend/                SPA React / TypeScript (Vite)
│   ├── public/              images produits, logos, favicon
│   └── src/
│       ├── api/             client Axios + appels typés
│       ├── context/         CartContext (useReducer), AuthContext, ToastContext
│       ├── hooks/           requêtes TanStack Query
│       ├── components/      ui/ (design system), layout/, product/, cart/, checkout/, home/
│       ├── pages/           une page par route
│       └── lib/             format TND, variantes, paramètres catalogue, stockage local
├── docker-compose.yml       MongoDB + API + front
├── render.yaml              Blueprint Render (API)
└── .github/workflows/ci.yml tests, build, images Docker, déploiement
```

### Flux de paiement

```
Navigateur                      API QART                         Stripe
    │  POST /checkout/payment-intent  │                               │
    │  { email, adresse, livraison } ─▶ relit le panier en base,      │
    │                                 │ vérifie le stock (409 sinon), │
    │                                 │ calcule livraison et total,   │
    │                                 │ crée la commande « pending » ─▶ PaymentIntent (tnd, millimes)
    │ ◀── clientSecret, orderId ──────│                               │
    │  confirmPayment (Payment Element, 3-D Secure) ─────────────────▶│
    │                                 │ ◀── webhook signé ────────────│ payment_intent.succeeded
    │                                 │ commande → « paid » (atomique, idempotent)
    │                                 │ décrémente le stock, vide le panier
    │  GET /orders/:id?token=… (polling 2 s) ◀─ « Payée »             │
```

## Choix techniques

- **Le serveur fait foi pour les prix.** Le client n'envoie que `{ productId, variantSku, quantity }`. Les totaux du panier et de la commande sont toujours recalculés depuis la base.
- **Montants en entiers (millimes).** 1 DT = 1 000 millimes. Aucun calcul de prix en flottant. Format d'affichage `2 899,000 DT` avec espaces insécables. Le TND est une devise à 3 décimales chez Stripe : le montant envoyé est en millimes, dernier chiffre à 0. Repli possible en EUR via `STRIPE_CURRENCY=eur` et `TND_TO_EUR_RATE`.
- **Panier anonyme par en-tête `X-Cart-Id`** (UUID en localStorage) plutôt que par cookie : l'API fonctionne entre domaines (Vercel ↔ Render) sans dépendre des cookies tiers. Expiration au bout de 7 jours grâce à un index TTL MongoDB, prolongée à chaque modification. À la connexion, le panier invité est fusionné dans celui du compte.
- **Webhook robuste.** Corps brut (`express.raw`) déclaré avant `express.json()`, signature vérifiée. Le passage `pending → paid` est une mise à jour conditionnelle atomique : un webhook rejoué ne décrémente le stock qu'une fois. La décrémentation utilise `$elemMatch` + `$gte` et ne survend jamais : un conflit est consigné dans `fulfillmentIssues`. Si le webhook tarde (ou en local sans Stripe CLI), la lecture d'une commande en attente interroge Stripe pour la réconcilier, avec la même fonction idempotente.
- **Une commande en attente par panier.** Revenir modifier l'adresse met à jour la commande et le PaymentIntent existants au lieu d'en créer de nouveaux.
- **Accès aux commandes.** Une commande est lisible par son propriétaire, un admin, ou un invité qui détient le jeton secret remis au paiement (comparaison à temps constant). Sinon l'API répond 404 pour ne pas révéler quels identifiants existent.
- **Sécurité.** Helmet, CORS restreint (`CLIENT_URL`), limitation de débit sur l'authentification et le paiement, validation zod de toutes les entrées, configuration validée au démarrage, hachage bcrypt, redirections de connexion limitées aux chemins internes.
- **État du panier : React Context + `useReducer`** (demandé par le sujet). Les données de catalogue passent par TanStack Query (cache, `keepPreviousData` pour des filtres sans saut d'écran).
- **Accessibilité.** Lien d'évitement, focus visible, tiroirs modaux avec piège du focus et touche Échap, combobox ARIA pour la recherche, groupes radio pour les variantes, régions `aria-live` pour les notifications, respect de `prefers-reduced-motion`.
- **Performance.** Découpage par route (Stripe.js n'est chargé que sur la page de paiement), images en lazy-loading avec image de repli, cache HTTP long sur les ressources hachées.

## Installation locale

Prérequis : Node.js ≥ 20, npm, Docker (ou un cluster MongoDB Atlas).

```bash
# 1. Dépendances (racine, backend, frontend)
npm run install:all

# 2. Variables d'environnement
cp backend/.env.example backend/.env       # MONGODB_URI, JWT_SECRET, clés Stripe…
cp frontend/.env.example frontend/.env     # VITE_API_URL, VITE_STRIPE_PUBLISHABLE_KEY

# 3. MongoDB local (ou renseigner l'URI Atlas dans backend/.env)
npm run db:up

# 4. Import du catalogue, des comptes de test et de 8 commandes de démo
#    (vérification sans base : npm --prefix backend run seed -- --dry-run ; sans les commandes : -- --no-orders)
npm run seed

# 5. API (http://localhost:4000) + front (http://localhost:5173) en parallèle
npm run dev
```

Sans clés Stripe, tout fonctionne sauf la création du paiement : l'interface l'indique clairement.

## Paiement Stripe en local

1. Récupérez les clés **test** dans le Dashboard Stripe : `sk_test_…` dans `backend/.env`, `pk_test_…` dans `frontend/.env`.
2. Transférez les webhooks vers l'API avec [Stripe CLI](https://stripe.com/docs/stripe-cli) :
   ```bash
   stripe login
   npm run stripe:listen      # affiche un whsec_… → STRIPE_WEBHOOK_SECRET dans backend/.env
   ```
3. Payez avec une carte de test (aussi listées sur la page de paiement en mode test) :

| Carte | Résultat |
|---|---|
| `4242 4242 4242 4242` | Paiement accepté |
| `4000 0025 0000 3155` | Authentification 3-D Secure |
| `4000 0000 0000 9995` | Refusé : fonds insuffisants |
| `4000 0000 0000 0002` | Refusé : carte refusée |

Date d'expiration future, CVC et code postal quelconques. Si votre compte Stripe refuse le TND (« Invalid currency: tnd », cas des comptes hors Tunisie) : `STRIPE_CURRENCY=eur`. C'est la valeur utilisée en production (`render.yaml`).

## Tests

```bash
npm test                       # backend + frontend
npm --prefix backend test      # 79 tests : unitaires + intégration API (MongoDB en mémoire, Stripe mocké)
npm --prefix frontend test     # 55 tests : composants, formulaire Stripe, page d’erreur, pages (paiement, compte, back-office), client API
npm run lint                   # ESLint backend + frontend, vérification TypeScript
```

- **Backend :** règles monétaires et de livraison, recherche, filtres et tri du catalogue, panier (stock, plafond de 5, fusion, TTL), checkout (totaux serveur, 409 de stock, réutilisation du PaymentIntent, panne Stripe), webhook avec **vraies signatures Stripe** (idempotence, survente, échec puis réussite), contrôle d'accès aux commandes, JWT.
- **Frontend :** format TND, logique des variantes, interactions du panier (mise à jour optimiste et retour arrière), validation du formulaire en français, express limité au Grand Tunis, étape de paiement, attente puis confirmation du webhook, erreurs d'API.

## Docker

```bash
docker compose up --build                 # front :8080 · API :4000 · MongoDB
docker compose exec api npm run seed      # premier lancement
```

Chaque application a son `Dockerfile` : l'API tourne en utilisateur non-root avec un healthcheck ; le front est compilé puis servi par nginx (fallback SPA, cache long des ressources).

## CI/CD et déploiement

Le workflow `.github/workflows/ci.yml`, à chaque push ou pull request :

1. **backend** : `npm ci` → lint → vérification des données → tests avec couverture
2. **frontend** : `npm ci` → typecheck → lint → tests → build
3. **docker** : construction des deux images
4. **deploy** (push sur `main` uniquement, après le succès des trois jobs) : déploiement facultatif par deploy hook Render ou CLI Vercel, chaque étape étant ignorée si son secret n'est pas configuré. Avec `render.yaml`, Render redéploie de lui-même une fois ces vérifications réussies.

### Mise en production (gratuite, un seul service)

En production, l'API Express sert aussi le front compilé (`frontend/dist`) : **un seul service Render, une seule URL**, pas de CORS ni de second hébergeur. Tout est décrit dans [`render.yaml`](render.yaml).

1. **MongoDB Atlas** (cluster gratuit, 512 Mo) : créez un cluster (région AWS Frankfurt de préférence), un utilisateur, et dans *Network Access* autorisez `0.0.0.0/0` (le plan gratuit de Render n'a pas d'IP fixe). Copiez l'URI `mongodb+srv://utilisateur:motdepasse@…/qart`.
2. **Render** : *New → Blueprint*, choisissez ce dépôt et collez l'URI dans `MONGODB_URI`. C'est tout : au premier démarrage, la base vide est remplie automatiquement (catalogue, comptes de test, commandes de démo, `AUTO_SEED=true`). L'URL publique est `https://qart-….onrender.com`.
3. **Stripe (facultatif)** : dans l'onglet *Environment* du service, ajoutez `STRIPE_SECRET_KEY`, `VITE_STRIPE_PUBLISHABLE_KEY` et `STRIPE_WEBHOOK_SECRET`. Le webhook se déclare dans Dashboard → Developers → Webhooks : endpoint `https://qart-….onrender.com/api/webhooks/stripe`, événements `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`. Sans ces clés, le site fonctionne et la page de paiement l'indique.

**Déploiement continu** : `autoDeployTrigger: checksPass` fait redéployer Render à chaque push sur `main`, **uniquement si les jobs GitHub Actions réussissent**.

**Plan gratuit** : le service se met en veille après 15 min sans trafic ; la requête suivante le réveille en une minute environ. Un webhook Stripe reçu pendant la veille est rejoué par Stripe, et la page de confirmation réconcilie de toute façon la commande avec Stripe.

**Variante front séparé (Vercel / Netlify)** : importez `frontend/` avec `VITE_API_URL` (URL de l'API) et `VITE_STRIPE_PUBLISHABLE_KEY`, et ajoutez l'URL du front à `CLIENT_URL` côté API. `vercel.json` et `public/_redirects` gèrent le routage SPA ; le job `deploy` du workflow publie sur Vercel si les secrets `VERCEL_*` sont définis.

Vérification de bout en bout : catalogue → ajout au panier → paiement avec `4242…` → page de confirmation « Payée » → stock décrémenté.

## API REST

Préfixe `/api`, JSON. Erreurs : `{ "error": { "message": "…en français…", "code"?, "details"? } }`.

| Méthode | Route | Description |
|---|---|---|
| GET | `/health` | État de l'API et de la base |
| GET | `/config` | Règles boutique (livraison, gouvernorats, statuts, cartes de test), sans secret |
| GET | `/banners` | Bannières d'accueil |
| GET | `/categories` | Catégories triées, avec le nombre de produits |
| GET | `/products` | `category`, `brand` (liste), `minPrice`, `maxPrice` (millimes), `inStock`, `promo`, `q`, `sort` (`price_asc`, `price_desc`, `newest`, `name`), `page`, `limit`. Renvoie `{ items, total, page, pages, facets }` |
| GET | `/products/featured` | Produits mis en avant |
| GET | `/products/:slug` | Fiche complète avec variantes |
| GET | `/products/:slug/related` | Produits de la même catégorie |
| GET | `/cart` | Panier (en-tête `X-Cart-Id` ou JWT) |
| POST | `/cart/items` | `{ productId, variantSku, quantity }`, 409 si le stock est insuffisant |
| PATCH | `/cart/items/:variantSku` | `{ quantity }` |
| DELETE | `/cart/items/:variantSku` · `/cart` | Retire une ligne · vide le panier |
| GET | `/checkout/shipping-methods?governorate=` | Modes de livraison, prix et disponibilité |
| POST | `/checkout/payment-intent` | `{ email, shippingAddress, shippingMethod }` → `{ clientSecret, orderId, orderNumber, accessToken, total, charge }` |
| POST | `/webhooks/stripe` | Webhook Stripe (corps brut, signature vérifiée) |
| GET | `/orders/:id?token=` | Commande (propriétaire, admin ou jeton) |
| GET | `/orders` | Commandes de l'utilisateur connecté |
| POST | `/auth/register` · `/auth/login` | → `{ token, user }` (fusionne le panier invité) |
| GET / PATCH | `/auth/me` | Profil · mise à jour du nom et de l'adresse par défaut (`address: null` la supprime) |
| GET | `/admin/orders?status=&q=` | Back-office : liste filtrée, recherche par n°, e-mail ou nom (sans accents) |
| GET | `/admin/stats` | Back-office : nombre de commandes par statut, chiffre d'affaires, panier moyen |
| PATCH | `/admin/orders/:id/status` | Back-office : `paid → shipped → delivered` |

## Comptes et données de test

| Compte | Mot de passe | Rôle |
|---|---|---|
| `admin@qart.test` | `Admin#2026` | admin (back-office `/admin`) |
| `yasmine@qart.test` | `Client#2026` | client : 3 commandes (payée, expédiée, livrée), adresse pré-remplie au paiement |
| `karim@qart.test` | `Client#2026` | client : une commande payée, un paiement échoué |

Le seed ajoute **8 commandes de démo** (marquées `demo: true`, remplacées à chaque seed) pour que l'espace client et le back-office soient utilisables avant de configurer Stripe. Elles utilisent les vrais articles et prix du catalogue et les frais de port calculés par le service de livraison ; elles ne décrémentent pas le stock.

Cas utiles dans le catalogue : rupture (`magon-pro-14` 32 Go, `dougga-m3` Sable), stock faible (`byrsa-vault-hdd` 4 To, `hamilcar-g17-pro`), promos (`elyssa-book-15`, `byrsa-velox-nvme` 1 To, `salammbo-c34-ultrawide`), combinaisons partielles (`dougga-k75`), livraison offerte dès 500 DT.

> Les marques (Elyssa, Hamilcar, Magon, Zama, Utica, Kerkouane, Byrsa, Salammbô, Dougga) sont fictives ; les prix sont des valeurs de démonstration.

Rapport de retour d'expérience : [`docs/RETOUR-EXPERIENCE.md`](docs/RETOUR-EXPERIENCE.md).
