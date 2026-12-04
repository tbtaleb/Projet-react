# Nerdvana

Nerdvana is a music-poster shop for players, daydreamers, and collectors. It uses a React + TypeScript storefront, an Express API, and MongoDB. The dashboard records customer orders and artist/album requests, displays genre sales statistics, and supports separate admin and staff access.

## Contents

- [Quick start](#quick-start)
- [Local links](#local-links)
- [Project structure](#project-structure)
- [How the app works](#how-the-app-works)
- [API reference](#api-reference)
- [Roles and access](#roles-and-access)
- [Validation and tests](#validation-and-tests)
- [CI pipeline](#ci-pipeline)
- [Troubleshooting and deployment notes](#troubleshooting-and-deployment-notes)

## Quick start

### Requirements

- Node.js and npm
- MongoDB running locally or reachable through a MongoDB URI

### Install and configure

Run commands from the project root:

```powershell
npm install
if (-not (Test-Path server\.env)) {
  Copy-Item server\.env.example server\.env
}
```

Edit `server/.env` and set `MONGODB_URI`. The copy step only runs when the local environment file is missing, so repeating it will not overwrite existing configuration. The example uses `mongodb://127.0.0.1:27017/nerdvana`.

To enable the dashboard, also set:

```dotenv
ADMIN_EMAIL=owner@example.com
ADMIN_PASSWORD=replace-with-a-private-password
JWT_SECRET=replace-with-a-random-secret-at-least-32-characters-long
```

Keep `server/.env` private. It is ignored by Git; do not paste these values into issues, chats, or source files. On API startup, Nerdvana creates an initial admin account from `ADMIN_EMAIL` and `ADMIN_PASSWORD` if that email is not already in MongoDB. The password is stored as a salted scrypt hash. Startup does not change an existing account's password if the environment value changes later.

### Enable Stripe test checkout

The checkout integration is intentionally **test-mode only**. In `server/.env`, add a Stripe test secret key and the webhook signing secret:

```dotenv
CLIENT_URL=http://localhost:5173
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_TEST_DINARS_PER_USD=3
```

The demo converts the cart total to USD using the chosen sandbox rate of **1 USD = 3 DT**, then rounds the complete order once to the nearest cent. This is a classroom demo rate, not a live exchange quote; the original DT total and USD test amount are both recorded on the purchase. The API rejects live Stripe secret keys; do not use this conversion or checkout code to collect real payments.

Install and authenticate the [Stripe CLI](https://docs.stripe.com/stripe-cli), then run this in a separate terminal while the API is running:

```powershell
stripe listen --forward-to localhost:4000/api/payments/webhook
```

Copy the `whsec_...` value printed by the CLI into `STRIPE_WEBHOOK_SECRET` in `server/.env`, then restart the API. Use Stripe's [test card details](https://docs.stripe.com/testing) only; never enter real card details into test mode. The server marks an order paid only after receiving a valid signed Stripe webhook. Stripe's current [global availability list](https://stripe.com/global) does not include Tunisia; confirm business-country and currency eligibility with Stripe before considering any live flow.

### Seed sample catalog data

With MongoDB available and `MONGODB_URI` configured:

```powershell
npm run seed --workspace server
```

The seed script adds four example genres, four original sample posters, and the `First Encore` curated pack. It is safe to rerun: existing seeded records are not duplicated.

### Start development servers

```powershell
npm run dev
```

This starts the API and Vite frontend together. Stop both with `Ctrl+C`.

### Available npm scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the API and frontend together from the project root. |
| `npm run build` | Type-check and create the frontend production build. |
| `npm run start` | Start the API only; it does not serve the frontend build. |
| `npm run dev --workspace server` | Start the API with Node watch mode. |
| `npm run start --workspace server` | Start the API without watch mode. |
| `npm run seed --workspace server` | Add missing sample genres, posters, and pack to MongoDB. |
| `npm test` | Run backend and frontend test suites. |
| `npm run test --workspace client` | Run the frontend component tests only. |
| `npm run test:watch --workspace client` | Run frontend tests in watch mode while editing. |
| `npm run dev --workspace client` | Start only the Vite frontend. |
| `npm run build --workspace client` | Type-check and build the frontend. |
| `npm run preview --workspace client` | Preview the already-built frontend. |

## Local links

| Page or service | URL | Purpose |
| --- | --- | --- |
| Storefront | [http://localhost:5173/](http://localhost:5173/) | Browse posters and packs, manage the local cart, start Stripe test checkout, and request an artist/album. |
| Dashboard | [http://localhost:5173/admin](http://localhost:5173/admin) | Sign in as an admin or staff user. |
| API health | [http://localhost:4000/api/health](http://localhost:4000/api/health) | Check whether the API is responding. |
| API base | [http://localhost:4000/api](http://localhost:4000/api) | API routes listed in the [API reference](#api-reference). |

Storefront navigation links jump to `#shop`, `#packs`, and `#request`. The dashboard link opens `/admin`. During development, Vite forwards browser requests beginning with `/api` to `http://localhost:4000`; this proxy is configured in [`client/vite.config.ts`](./client/vite.config.ts).

## Project structure

### Root

| File | Purpose |
| --- | --- |
| [`package.json`](./package.json) | npm workspaces and commands for starting both apps, building the client, and starting the API. |
| [`package-lock.json`](./package-lock.json) | Locked dependency versions for reproducible npm installs. |
| [`.gitignore`](./.gitignore) | Excludes dependencies, build output, environment files, and local uploads. |
| [`README.md`](./README.md) | Setup, architecture, flows, API, validation, and operational notes. |
| [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) | GitHub Actions workflow for tests, backend syntax checks, frontend build, and build-artifact upload. |

### Frontend: `client/`

| File | Purpose |
| --- | --- |
| [`client/index.html`](./client/index.html) | Vite HTML shell and React mounting element. |
| [`client/package.json`](./client/package.json) | React, TypeScript, Vite, Vitest, Testing Library dependencies, and frontend scripts. |
| [`client/tsconfig.json`](./client/tsconfig.json) | Strict TypeScript settings, including checks for unused locals and parameters. |
| [`client/vite.config.ts`](./client/vite.config.ts) | React plugin, `/api` development proxy, and jsdom/Vitest configuration. |
| [`client/src/test/setup.ts`](./client/src/test/setup.ts) | Testing Library DOM matchers and per-test cleanup. |
| [`client/.gitignore`](./client/.gitignore) | Ignores frontend dependencies, build output, logs, and editor files. |
| [`client/src/main.tsx`](./client/src/main.tsx) | React entry point; renders the storefront normally and the dashboard at `/admin`, then loads both stylesheets. |
| [`client/src/type/index.ts`](./client/src/type/index.ts) | Shared TypeScript types for catalog entries, cart items, purchases, requests, dashboard statistics, and users. |
| [`client/src/style/index.css`](./client/src/style/index.css) | Global theme, typography, storefront, cart, and existing catalog-dashboard styles. |
| [`client/src/style/dashboard.css`](./client/src/style/dashboard.css) | Dashboard panels, order/request lists, analytics, user-management, checkout, and request-form styles. |
| [`client/src/components/shared/api.ts`](./client/src/components/shared/api.ts) | Shared fetch helper; sends cookies, parses API errors, and handles empty responses. |
| [`client/src/components/shared/formatPrice.ts`](./client/src/components/shared/formatPrice.ts) | Converts millimes to a formatted Tunisian dinar (`DT`) display. |
| [`client/src/components/client-area/Storefront.tsx`](./client/src/components/client-area/Storefront.tsx) | Loads catalog data, owns genre selection and local cart state, and assembles the storefront. |
| [`client/src/components/client-area/catalog/CatalogSection.tsx`](./client/src/components/client-area/catalog/CatalogSection.tsx) | Genre filters and poster listing cards. |
| [`client/src/components/client-area/catalog/PackSection.tsx`](./client/src/components/client-area/catalog/PackSection.tsx) | Displays shop-curated packs and their included posters. |
| [`client/src/components/client-area/cart/CartPanel.tsx`](./client/src/components/client-area/cart/CartPanel.tsx) | Shopping bag, quantity controls, subtotal, customer details, and Stripe Checkout redirect. |
| [`client/src/components/client-area/cart/CartPanel.test.tsx`](./client/src/components/client-area/cart/CartPanel.test.tsx) | Tests checkout request payload, redirect callback, and visible API errors. |
| [`client/src/components/client-area/requests/ArtistRequestForm.tsx`](./client/src/components/client-area/requests/ArtistRequestForm.tsx) | Anonymous customer form for requesting an artist, an album, or both. |
| [`client/src/components/client-area/requests/ArtistRequestForm.test.tsx`](./client/src/components/client-area/requests/ArtistRequestForm.test.tsx) | Tests successful request submission, field clearing, and API validation errors. |
| [`client/src/components/client-area/Storefront.test.tsx`](./client/src/components/client-area/Storefront.test.tsx) | Tests genre filtering, local cart persistence/restoration, and clearing the cart only after a paid return status. |
| [`client/src/components/dashboard/AdminDashboard.tsx`](./client/src/components/dashboard/AdminDashboard.tsx) | Sign-in/session handling, role-aware dashboard navigation, and admin catalog management. |
| [`client/src/components/dashboard/sections/PurchasePanel.tsx`](./client/src/components/dashboard/sections/PurchasePanel.tsx) | Lists purchases, payment status, delivery details, line items, totals, and fulfillment status. |
| [`client/src/components/dashboard/sections/AnalyticsPanel.tsx`](./client/src/components/dashboard/sections/AnalyticsPanel.tsx) | Displays paid-order counts, paid sales value, cancellations, and posters sold by genre. |
| [`client/src/components/dashboard/sections/RequestPanel.tsx`](./client/src/components/dashboard/sections/RequestPanel.tsx) | Lists artist/album requests and lets staff update their status. |
| [`client/src/components/dashboard/sections/UserManagementPanel.tsx`](./client/src/components/dashboard/sections/UserManagementPanel.tsx) | Admin-only creation, role assignment, activation, and deactivation of dashboard users. |

### Backend: `server/`

| File | Purpose |
| --- | --- |
| [`server/package.json`](./server/package.json) | API dependencies and the `dev`, `start`, `seed`, and `test` scripts. |
| [`server/.env.example`](./server/.env.example) | Shareable template for API, database, dashboard, and Stripe test configuration. Copy it to `server/.env`; never commit the real environment file. |
| [`server/src/index.js`](./server/src/index.js) | Express application, catalog/order/payment/webhook routes, input validation, uploads, serialization, and API errors. |
| [`server/src/stripeTestPayments.js`](./server/src/stripeTestPayments.js) | Validates and converts the server-calculated DT total to a rounded USD sandbox amount. |
| [`server/test/stripeTestPayments.test.js`](./server/test/stripeTestPayments.test.js) | Focused tests for the demo exchange rate, rounding, and invalid inputs. |
| [`server/src/database.js`](./server/src/database.js) | Loads environment configuration and connects Mongoose to `MONGODB_URI`. |
| [`server/src/adminAuth.js`](./server/src/adminAuth.js) | Initial admin bootstrap, login/logout cookie, session authentication, and admin/staff authorization middleware. |
| [`server/src/passwords.js`](./server/src/passwords.js) | Salted scrypt password hashing and constant-time password verification. |
| [`server/src/seed.js`](./server/src/seed.js) | Idempotent sample genre, poster, and curated-pack seeding. |
| [`server/src/models/Genre.js`](./server/src/models/Genre.js) | Genre name and unique URL-safe slug. |
| [`server/src/models/Product.js`](./server/src/models/Product.js) | Poster metadata, genre reference, image path, size, and size-derived price. |
| [`server/src/models/Pack.js`](./server/src/models/Pack.js) | Curated pack definition and references to one through five posters. |
| [`server/src/models/Purchase.js`](./server/src/models/Purchase.js) | Customer delivery details, item/price snapshots, fulfillment state, payment state, USD test amount, and Stripe session ID. |
| [`server/src/models/ArtistRequest.js`](./server/src/models/ArtistRequest.js) | Anonymous artist/album request and its dashboard status. |
| [`server/src/models/User.js`](./server/src/models/User.js) | Admin/staff identity, password hash, role, and active state. |

`server/uploads/` is created at runtime and stores uploaded poster images for local development. Use hosted object storage for a deployed environment.

## How the app works

### Catalog and pricing

- The storefront requests genres, posters, and packs from the public catalog API.
- Poster prices are determined by print size on the server: A3 is 8 DT (`8000` millimes) and A4 is 4 DT (`4000` millimes).
- A pack contains one to five distinct posters. Its price is the sum of the current member poster prices; no extra pack discount is applied. Free stickers are included, without a promised count.
- Admin poster uploads accept PNG, JPEG, or WebP images up to 5 MB. Upload files are saved under `server/uploads/`.

### Cart and purchase flow

1. The browser stores a guest cart in local storage under `nerdvana.cart.v2`. It is not an account-based or cross-device cart.
2. The customer opens the bag and enters a name, phone number, and delivery address.
3. The browser sends item IDs, quantities, and customer details to `/api/payments/checkout-session`. The API looks up the current catalog, calculates prices itself, and rejects unavailable or invalid items.
4. The API stores a `Purchase` in `pending_payment`, converts the complete server-calculated total using the sandbox-only `1 USD = 3 DT` rate, and creates a Stripe-hosted Checkout Session in USD.
5. After Stripe redirects the browser back, the storefront checks the order state but does not trust the redirect as proof of payment. Only a signed `checkout.session.completed` (or async-success) webhook changes `paymentStatus` to `paid` and fulfillment `status` to `confirmed`.
6. The cart is cleared only after the backend reports that webhook-confirmed paid state. A cancelled checkout keeps the cart. The dashboard can then move the paid order through `preparing`, `shipped`, or `completed`.

**This is a test-mode integration, not a live payment service.** The server accepts only `sk_test_` keys, the hosted checkout uses test USD amounts, and the rate is not a real FX quote. Refund handling and live payments are not implemented. Previous offline orders remain labeled as offline and are not included in paid-sales analytics.

Purchase validation currently limits each request to 1–50 line items and 1–99 units per line. Name, phone, and address are required. The API validates the name and address lengths and requires at least seven digits in the phone number after removing punctuation.

### Artist and album requests

Customers may provide an artist, an album, or both. Contact details are not requested or stored for these suggestions. Requests start with status `new`; staff or admins can change the status to `reviewing`, `completed`, or `declined`.

### Sales analytics

The analytics API counts only Stripe-webhook-confirmed paid purchases and excludes cancelled purchases from paid-order and sales-value totals. Sales value is shown in DT using the original catalog total; each purchase also stores the USD test amount actually presented to Stripe. For genre popularity, it counts each poster in a pack toward that poster’s genre, multiplied by the number of packs ordered. Standalone poster quantities are counted the same way. Genre names are snapshotted at purchase time.

### Dashboard login and roles

- Configure the initial admin using `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a `JWT_SECRET` of at least 32 characters.
- The first API startup creates that admin if the email does not exist. Passwords are stored as salted scrypt hashes.
- Successful login sets an HTTP-only `nerdvana_admin` cookie. Dashboard sessions last two hours; the API reloads the user and role for protected requests, so deactivated accounts lose access.
- Login attempts are limited to 10 per 15 minutes.
- **Admin:** view/manage purchases, requests, analytics, catalog, and dashboard users.
- **Staff:** view purchases, requests, and analytics; update order and request statuses. Staff cannot manage the catalog or dashboard users.
- Users must be created by an admin. Passwords for newly created dashboard accounts must be at least 10 characters.
- An admin cannot demote or deactivate their own account, and the API refuses to remove the last active admin.

The admin bootstrap values are only used when creating the first account; changing `ADMIN_PASSWORD` later does not reset a password already stored in MongoDB. There is no password-reset workflow in the current UI.

## API reference

The development API base is `http://localhost:4000`. JSON routes return JSON except logout, which returns `204 No Content`. Dashboard routes use the HTTP-only session cookie.

| Method | Path | Access | Purpose and body |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health response: `{ "status": "ok" }`. |
| `GET` | `/api/genres` | Public | List genres (`id`, `name`, `slug`). |
| `GET` | `/api/products` | Public | List posters, including nested genre and `priceMillimes`. |
| `GET` | `/api/packs` | Public | List packs, included poster details, calculated price, and sticker flag. |
| `POST` | `/api/payments/checkout-session` | Public | Body: `{ "customer": { "name", "phone", "address" }, "items": [{ "type": "poster or pack", "itemId", "quantity" }] }`. Recalculate prices from MongoDB, create a pending purchase and a Stripe test-mode Checkout Session, then return `{ "checkoutUrl" }`. |
| `GET` | `/api/payments/sessions/:sessionId` | Public | Return the purchase ID and payment state for a Checkout Session; customer details are not exposed. |
| `POST` | `/api/payments/webhook` | Stripe signature | Verify Stripe's signature from the raw request body and update payment/order state idempotently. |
| `POST` | `/api/purchases` | Deprecated | Returns `410`; use `/api/payments/checkout-session` so purchases cannot bypass payment. |
| `POST` | `/api/requests` | Public | Create an anonymous suggestion. Body: `{ "requestedArtist": "…", "requestedAlbum": "…" }`; at least one field is required. |
| `POST` | `/api/admin/login` | Public, rate-limited | Body: `{ "email", "password" }`; sets dashboard cookie and returns the signed-in user summary. |
| `GET` | `/api/admin/session` | Staff or admin | Return the current user summary. |
| `POST` | `/api/admin/logout` | Public | Clear the dashboard cookie. |
| `GET` | `/api/admin/purchases` | Staff or admin | Return the latest 100 purchases. |
| `PATCH` | `/api/admin/purchases/:id` | Staff or admin | Update fulfillment status on paid or legacy offline orders. Test-mode paid orders cannot be cancelled because refunds are not implemented. |
| `GET` | `/api/admin/requests` | Staff or admin | Return the latest 100 artist/album requests. |
| `PATCH` | `/api/admin/requests/:id` | Staff or admin | Update `status` to `new`, `reviewing`, `completed`, or `declined`. |
| `GET` | `/api/admin/analytics` | Staff or admin | Return `paidOrders`, `cancelledOrders`, `revenueMillimes`, and sorted `genreSales`. Paid totals and genre sales include only webhook-confirmed payments. |
| `GET` | `/api/admin/users` | Admin | List users without password hashes. |
| `POST` | `/api/admin/users` | Admin | Create a user with `name`, `email`, `password`, and `role` (`admin` or `staff`). |
| `PATCH` | `/api/admin/users/:id` | Admin | Update a user’s `role` and `isActive` fields. |
| `POST` | `/api/admin/genres` | Admin | Create a genre with `{ "name": "…" }`; slug is generated by the API. |
| `POST` | `/api/admin/products` | Admin | Multipart form with `title`, `genreId`, `size`, optional `artist`/`album`/`song`, and required `image`. |
| `POST` | `/api/admin/packs` | Admin | JSON body with `title`, optional `description`, and one-to-five unique `posterIds`. |

Invalid input returns a client error with an `error` message. Duplicate unique values return `409`; invalid image types return `400`; images over 5 MB return `413`. Unexpected server errors are logged by the API and return a generic `500` message.

## Validation and tests

The project has backend tests for Stripe test-key validation and currency conversion, plus frontend component tests using Vitest, jsdom, and Testing Library. Run both suites and build the frontend with:

```powershell
npm test
npm run build
```

Frontend tests mock API responses, so they do not need MongoDB, Stripe credentials, or network access. They cover checkout submission/error handling, artist/album requests, catalog genre filtering, cart persistence across reloads, and the Stripe return flow. The client build runs `tsc --noEmit` followed by Vite’s production build. To check backend JavaScript syntax in PowerShell:

```powershell
Get-ChildItem server\src -Recurse -Filter *.js | ForEach-Object {
  node --check $_.FullName
  if (-not $?) { exit 1 }
}
```

Earlier manual integration checks for the storefront and dashboard covered:

- Anonymous artist/album request creation and rejection of an empty request.
- Admin bootstrap/login, staff dashboard access, staff denial for catalog and user-management routes, and loss of access after deactivation.
- Genre analytics counting individual posters inside packs and excluding cancelled orders from totals.
- Storefront catalog loading and cart add/remove/checkout form rendering in the browser.

The earlier integration checks used disposable test records and a separate temporary MongoDB database; those test records/databases were removed after validation. Automated tests cover frontend flows and sandbox currency conversion. A real Checkout Session and signed webhook round trip still require private Stripe test keys and the Stripe CLI, so they have not been exercised here.

## CI pipeline

[`ci.yml`](./.github/workflows/ci.yml) runs on pushes, pull requests, and manual dispatches. It installs the locked npm dependencies with Node.js 24, runs `npm test`, checks backend JavaScript syntax, and builds the frontend. On non-PR runs, it uploads `client/dist/` as a seven-day GitHub Actions artifact.

This is CI plus a downloadable build artifact; it does **not** automatically deploy the app. For a separate frontend and API deployment, set `VITE_API_URL` on the frontend to the API service origin (without `/api`), and set `CLIENT_URL` on the API to the exact frontend origin. The API uses `CLIENT_URL` to allow credentialed CORS requests and secure cross-site dashboard cookies. Configure production environment variables as platform secrets.

## Troubleshooting and deployment notes

- **MongoDB connection fails:** start MongoDB and verify `MONGODB_URI` in `server/.env`.
- **Dashboard says access is not configured:** check that `JWT_SECRET` is at least 32 characters and set `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Restart the API after changing configuration.
- **Login still rejects the environment password:** if the admin account already exists, changing `ADMIN_PASSWORD` does not update its stored hash. There is no password-reset feature yet.
- **Catalog does not load:** make sure the API is listening on port 4000 and that MongoDB contains catalog records. Run the seed command for sample content.
- **Image upload fails:** check the PNG/JPEG/WebP format and the 5 MB limit.
- **Checkout says Stripe is not configured:** set a private `sk_test_...` key, start `stripe listen --forward-to localhost:4000/api/payments/webhook`, copy its `whsec_...` value into `STRIPE_WEBHOOK_SECRET`, and restart the API.
- **The order remains pending after test checkout:** keep the Stripe CLI listener running and verify its forwarding URL and webhook secret. The order is intentionally not marked paid by the success-page redirect.

The local cart is browser-specific. Orders store customer phone numbers and delivery addresses in MongoDB, so protect the database and backups. Before deployment, configure HTTPS, use hosted image storage, and confirm the business country and currency eligibility with Stripe or choose an appropriate provider. This test-only USD conversion and payment flow must not be used for live payments.
