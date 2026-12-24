# Jerlia — Jewellery E-commerce

Jerlia is a fine-ring e-commerce store. Prices are stored as integer cents (USD), the catalog currently covers rings only, and new orders are paid online through Razorpay (test mode only for now). Shipping addresses are accepted in the United States only. Cash on delivery is no longer offered for new orders, but existing legacy COD orders remain readable in the storefront confirmation lookup and the admin panel.

## Stack

- **Frontend:** React + Vite + TypeScript + Tailwind CSS + React Router (`frontend/`)
- **Backend:** Node.js + Express + TypeScript + Prisma (`backend/`)
- **Database:** PostgreSQL 16
- **Development:** Docker Compose with hot reload (`docker-compose.yml`, project `website`, frontend on `http://localhost:5173`, API on `http://localhost:4000`, Mailpit email inbox on `http://localhost:8025`)
- **Production:** multi-stage Docker images, Nginx serving the built app and proxying the API (`docker-compose.prod.yml`, project `jerlia-prod`, app on port `8080`)

## Project structure

```
/
├── AGENTS.md
├── README.md
├── docker-compose.yml            # development stack
├── docker-compose.prod.yml       # production stack (project: jerlia-prod)
├── .env.example                  # development env template
├── .env.production.example       # production env template (secrets empty)
├── deploy/https/                 # optional HTTPS overlay for production
├── scripts/
│   ├── backup.sh                 # database + uploads backup
│   └── restore.sh                # safe temp-DB / guarded production restore
├── frontend/
│   ├── Dockerfile                # multi-stage build -> nginx-unprivileged on 8080
│   ├── nginx/                    # Nginx site config, security headers, shared locations
│   └── src/
└── backend/
    ├── Dockerfile                # multi-stage build -> non-root Node runtime on 4000
    ├── docker-entrypoint.sh      # env validation, migrations, category bootstrap, start
    ├── prisma/                   # schema, migrations, seed, create-admin script
    └── src/
```

## Local development

Prerequisites: Docker Desktop (or Docker Engine + Compose plugin) and Git.

1. Create your local env file from the template:
   ```bash
   cp .env.example .env
   ```
2. Build and start the stack:
   ```bash
   docker compose up --build -d
   ```
3. Check it is running:
   - Storefront: http://localhost:5173
   - Backend health (includes a DB check): http://localhost:4000/api/health
   - Development email inbox (Mailpit): http://localhost:8025
   - From another device on the same network: `http://<your-computer-LAN-IP>:5173` (for example `http://192.168.29.25:5173`). The development frontend calls the API with relative `/api` URLs, and Vite proxies `/api` and `/uploads` to the backend, so no `VITE_API_URL` setting or CORS change is needed.

The development backend runs committed migrations on startup. To add sample catalog data to the **development** database only:

```bash
docker compose exec backend npm run prisma:seed
```

Useful development commands:

```bash
docker compose logs -f backend      # follow backend logs
docker compose logs -f frontend     # follow frontend logs
docker compose exec backend npm test
docker compose exec backend npm run build
docker compose exec frontend npm run build
docker compose down                 # stop containers, keeps DB volume
```

Never run `docker compose down -v` on a database you want to keep: it deletes the volumes (database and uploaded images).

To create an admin user in development, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, run `docker compose up -d backend`, then:

```bash
docker compose exec backend npm run admin:create
```

## Online payments, checkout settings & invoices

### Razorpay

New orders use Razorpay Standard Checkout. Development accepts **test keys only**; production also accepts live keys (see [Going live with payments](#going-live-with-payments)). Add your own test keys to `.env` (or `.env.production` for the production stack):

```bash
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

- Keys are read only by the backend; the browser receives the `key_id` when a payment session starts. Never commit real or test secret keys.
- Leave the keys empty to disable online checkout. Checkout is refused with a clear message until keys are configured, and outside production a live key (`rzp_live_...`) counts as no key, so testing can never charge a real card.
- Recreate the backend after changing env values:
  ```bash
  docker compose up -d backend
  ```
- Order creation happens server-side. The server calculates the total from its own prices, admin shipping/duty settings, and stock, creates the Razorpay order for that exact integer USD-cent amount, and never trusts amounts sent by the browser.
- After payment, the browser's payment details are verified on the server with the Razorpay signature. The order is marked paid only after successful verification, and the cart is cleared only then.
- For payments completed while the customer closes the tab, configure a Razorpay webhook pointing to `https://<your-public-site>/api/payments/razorpay/webhook` with events `payment.captured`, `order.paid`, and `payment.failed`, using the same `RAZORPAY_WEBHOOK_SECRET`. The webhook verifies the raw request body signature, checks that the paid amount and currency match the stored order, and records each event ID so duplicate deliveries and retries are safe (a payment is marked paid at most once).
- Local development needs a public HTTPS tunnel to the backend (for example the API on port `4000`) for Razorpay to reach the webhook; browser verification still confirms payments during local testing.
- New orders reserve stock for 30 minutes while awaiting payment. If payment is not completed in time, the reservation expires and the unpaid order is automatically cancelled (`CANCELLED` with `expiryCancelledAt` recorded and payment status `PAYMENT_FAILED`) instead of staying pending, and the stock is released exactly once (a background sweep runs every minute and also runs on order/admin reads). If a verified payment arrives after expiry, the order is revived to `PENDING`, marked `PAID`, and stock is reserved again when available. A one-time migration cancels older orders whose stock was already released before automatic cancellation existed, without releasing stock a second time.
- Order states: payment status is `AWAITING_PAYMENT`, `PAID`, or `PAYMENT_FAILED`; fulfilment status remains `PENDING → CONFIRMED → SHIPPED → DELIVERED`, with `CANCELLED` allowed from `PENDING`/`CONFIRMED`. Unpaid orders cannot move into fulfilment. Cancelling a paid order requires recording a refund decision (`REFUND` or `NO_REFUND`, with optional note) in the admin panel; refunds themselves are processed in the Razorpay dashboard.
- Billing details are collected by Razorpay and may be international; the shipping address form on Jerlia accepts US addresses only (US state dropdown and US ZIP code validation).

#### Going live with payments

1. In the Razorpay dashboard, finish account activation, make sure international payments in USD are enabled, and keep **automatic capture** on (Account & Settings → Payments Capture). Razorpay refunds payments that are never captured.
2. In live mode, create the API keys and a webhook as described above. Live and test mode have separate keys and webhooks.
3. Put the live `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` in `.env.production` yourself, then recreate the backend. The admin sidebar changes to "Live payments".
4. Place one small real order, check that it becomes paid, and refund it in the Razorpay dashboard.

### Development-only test payment provider (`PAYMENT_PROVIDER=fake`)

To test checkout locally without Razorpay keys, set this in `.env` and recreate the backend:

```bash
PAYMENT_PROVIDER=fake
```

```bash
docker compose up -d backend
```

- Razorpay remains the default and is used when `PAYMENT_PROVIDER` is unset or `razorpay`. With `fake`, no Razorpay keys are needed; leave them empty.
- The fake checkout screen is clearly labelled **`TEST PAYMENT - no real money`** and offers three buttons: **`Pay successfully`**, **`Fail payment`**, and **`Close without paying`**.
- Only the payment screen and signature step are replaced. Orders still use the same server-side price/shipping/duty calculation, idempotency key, stock reservation, 30-minute expiry and release, payment verification endpoint, and order states as Razorpay. Successful fake payments are verified against the server-stored fake order id and stored as paid; failed or closed payments keep the stock reservation until it expires or a later retry succeeds.
- Fake payment routes and the fake provider module are unreachable when `NODE_ENV=production`. Production startup refuses `PAYMENT_PROVIDER=fake` (a startup validation error) and only `razorpay` is allowed there.

### Shipping fee & import duty settings

Before checkout can accept orders, an admin must save **Admin → Settings** (`/admin/settings`):

- **Flat US shipping fee** in USD (for example `15.00`; enter `0.00` for free shipping).
- **US import duty** as a percentage of the merchandise subtotal, up to 2 decimals (for example `5.25`; `0` is allowed).

Both values start at zero and are marked "configured" only when an admin saves the form for the first time (saving zero values is allowed). Until then, the storefront shows a notice and the API refuses new orders. Checkout displays the shipping fee, the calculated duty line labelled **"US import duties included"**, and the total. The shipping fee and duty rate/amount are stored on each order, and the server uses the same stored rates to calculate the Razorpay amount. Duty is computed with integer cents math and rounded to the nearest cent.

### Order emails

Order emails are sent over SMTP using these backend environment variables (see `.env.example` and `.env.production.example`; never commit real credentials):

```bash
SMTP_HOST=...
SMTP_PORT=587
SMTP_USER=...
SMTP_PASSWORD=...
MAIL_FROM=Jerlia <orders@your-domain.example>
STORE_ALERT_EMAIL=orders@your-domain.example
```

- In development, `docker-compose.yml` runs **Mailpit** and defaults the backend to `SMTP_HOST=mailpit` and `SMTP_PORT=1025`, with `MAIL_FROM=Jerlia <orders@jerlia.local>`. Every development email is captured in the Mailpit web inbox at **http://localhost:8025**; nothing is actually delivered to customers.
- Emails are queued in an outbox per order event: a customer receipt when payment is verified, an admin alert for each paid order to `STORE_ALERT_EMAIL`, and a customer shipped email when an admin marks an order shipped.
- Marking an order shipped requires both a tracking number and a carrier; the shipped email includes them.
- Each email is sent at most once per order/event, even when Razorpay retries a webhook or the customer reloads the confirmation page. A failed or unconfigured email is recorded on the order in the admin panel with a short safe error reason, and the admin can retry it from the order detail page. Already-sent emails cannot be resent.
- Email failures never undo or block a verified payment, order confirmation, or shipment status update. Email contents, raw SMTP errors, and customer details are never written to logs.
- The order confirmation page only mentions the receipt email when it was actually sent.

### Invoices (Indian export)

Admins can download an HTML invoice for each **paid** order from the order detail page (or `GET /api/admin/orders/:orderNumber/invoice`, admin session required). Unpaid and legacy COD orders do not have invoices.

- Complete the seller details in **Admin → Settings** first: legal name, address, GSTIN, IEC, and LUT reference (country of origin defaults to `India`). Invoice download is blocked with a clear message listing any missing fields until all of these are saved.
- Each product has an HS code (default `7113`, editable in the admin product form). The HS code is snapshotted onto the order item when the order is placed, so later product edits do not change past invoices.
- Every paid order gets its own sequential invoice number per Indian financial year (April 1–March 31, evaluated in IST), formatted like `JER/2026-27/0001`. The number is allocated once inside the payment transaction and is never reused, even if the order is later cancelled. Paid orders created before numbering existed are backfilled once.
- The invoice shows exporter/seller and buyer/consignee details, invoice number and date, order number, HS code, quantity, unit price and line totals in USD, shipping and US import duty lines, total paid, the declaration **"Supply meant for export under LUT without payment of IGST"**, and the payment reference.
- The invoice is a practical export document template, not a guarantee of legal or tax completeness. **Check with your CA** to confirm it meets your GST/export requirements before relying on it.

### Product configurator options, engraving & ring detail page

- Admins can add up to three optional option groups per product in **Admin → Products**: **Metal colour**, **Purity**, and **Carat**. Each group has an editable heading and a fixed set of values with an **enabled** checkbox and a USD price adjustment (Yellow gold / White gold / Rose gold / Platinum; 10K / 14K / 18K / PT950; 1ct / 1.5ct / 2ct / 3ct / 4ct). Disabling an option hides it from the storefront and makes it unavailable to orders. Products with no option groups behave exactly as before.
- The server always calculates the unit price as `base price + size adjustment + option adjustments (+ engraving price)`, stores prices as integer USD cents, and rejects unknown, disabled, missing, or duplicated options as well as negative totals. Client totals are display-only.
- Each product also has **Ships in (business days)** (`dispatchDays`, 1–90, default 3) and **Made to order** (`madeToOrder`, default off). The ring page shows "In stock – ships in X business days" or "Made to order – ships in Y business days". Product images can carry an optional **metal tag**; when the shopper picks a metal colour that has tagged gallery images, the gallery switches to those images and otherwise keeps showing all images.
- The ring detail page (`/rings/:slug`) is a configurator: live price, metal colour swatches, Purity/Carat buttons, ring size selector with the size guide, availability, expandable **Add engraving (optional)** (up to 20 letters/numbers/spaces/basic punctuation, live counter and preview), **Drop a hint** dialog (copy link, Web Share API where supported, `mailto:` email), **Add to bag**, **Buy it now** (adds the configured ring and opens `/checkout`), trust row, returns line, a **Your ring** summary card with thumbnails, and **Details & care** / **Shipping & returns** accordions. On phones a sticky bottom bar shows the live price and Add to bag. All option selections and engraving pass through Zod validation.
- Selected options are stored on cart lines (same ring with different options/engraving are separate lines), priced by `POST /api/cart/quote`, and snapshotted onto order items (`selectedOptions`, `engravingText`, `engravingPriceCents`). They are shown in the cart drawer, cart page, checkout summary, order confirmation, admin order detail, order emails, and the export invoice. Existing orders and legacy carts/order payloads without options keep working unchanged.
- **Admin → Settings → Product page configurator** controls the optional engraving price (USD, default `0.00`, charged only when engraving text is entered), the returns line (default "Easy returns – see our Returns policy", linked to `/returns`), and four trust items. Each trust item has an enabled toggle, a label, and an icon from the fixed list `shield`, `receipt`, `hand`, `lock`, `truck`, `gem`; defaults are **Insured shipping to the USA**, **Duties shown at checkout**, **Handcrafted in India**, and **Secure payment**. Keep labels factual and avoid unverified claims such as "certified" or "conflict-free".
- **DEMO products (development database only):** `backend/prisma/apply-demo-options.ts` is a safe, idempotent one-time script (not a migration) that applies the three option groups, `madeToOrder = true`, and `dispatchDays = 15` to every product whose name starts with `DEMO – `. Run it once against the dev database:
  ```bash
  docker compose exec -T backend npx tsx prisma/apply-demo-options.ts
  ```
  It refuses to run when `NODE_ENV=production`.

### Ring sizing and real-size drawings

`/ring-size-guide` turns the visitor's screen into a ring gauge after they match a bank card on it. The size and
the screen scale stay in that browser only. Ring pages use the same maths (`frontend/src/lib/ringSize.ts`,
`stoneGeometry.ts`) to draw the chosen stone on a finger beside a US quarter. Stone sizes are estimates from
typical proportions, so always label them "about".

### Workshop board, job cards and bench photos

- `/admin/workshop` lists open paid orders by stage, the most urgent first, with a button for each simple step.
- **Job card** (from the board or an order) prints what to make at real size. It never shows the customer or a price.
- **Bench photos** on an order appear on that customer's private tracking page. They are stored in the
  `OrderPhoto` table, not in `/uploads`, because `/uploads` is public. They are re-encoded, which removes
  location data. Limits: 10 MB each, 12 per order. Customer photo links stop working after an hour.

The line figures on the empty bag, tracking and no-results pages come from
[Hairline](https://github.com/lucasmarkes/hairline) (MIT). The design follows
[Hallmark](https://github.com/Nutlope/hallmark) (MIT) and
[unslop](https://github.com/heydamir/unslop) (CC BY 4.0).

### Policy pages

Shipping, Returns, Contact, Terms and Conditions, and Privacy Policy are stored in the database and editable in **Admin → Policies**. Each page is seeded with a clearly marked `[DRAFT - REVIEW WITH LAWYER]` outline only — not finished legal wording — and every page should be reviewed by a lawyer and replaced with your own policy before publishing. All five pages are linked in the storefront footer and at checkout.

### Diamond shape & product image order

- Each product has an optional diamond `shape`: `ROUND`, `OVAL`, `PEAR`, `EMERALD`, `RADIANT`, `MARQUISE`, `CUSHION`, `ELONGATED_CUSHION`, `ELONGATED_HEXAGON`, `PRINCESS`, `ASSCHER`, or `TOI_ET_MOI`. Existing and unset products keep `null`.
- Admins pick a shape (or **Not specified**) in **Admin → Products**. The public listing API accepts `GET /api/products?shape=ROUND` and returns `400` for invalid values; results can be combined with the stone filter.
- The home page **Shop by shape** section links to `/rings?shape=...` for all 12 shapes. The `/rings` page has a Shape filter with line icons that lists only shapes with active products (sidebar on desktop, quick chips and a filter section in the mobile drawer on phones), and active filter chips can remove it. Shape appears on product cards and in the ring detail **Details** tab when set.
- In **Admin → Products**, images can be reordered with **Up** / **Down** or **Make main image**. The first image is the main image, and saving stores the new order as `sortOrder` 1, 2, 3, … with alt text preserved.

### Backend tests

Backend tests run against the dedicated `jerlia_test` database only and mock all Razorpay HTTP calls and email sending (no real network, keys, or mail needed; tests clear SMTP settings so nothing is sent). They cover tampered client prices/amounts, invalid payment signatures, invalid webhook signatures, duplicate webhook deliveries, automatic cancellation of expired unpaid orders (30-minute hold, stock released exactly once, late-payment revival), COD rejection, US-only address validation, unconfigured checkout refusal, admin settings, refund decisions, legacy COD readability, invoice numbering per Indian financial year, HS code snapshots and seller-detail gating, invoice exports, order email outbox idempotency/failure/retry and shipped emails, editable policy drafts, product option pricing and validation, engraving validation and fees, cart quote and order snapshots for options/engraving, configurator store settings, the development-only fake provider (success, failure, close/idempotency and stock release), and production environment validation including refusal of `PAYMENT_PROVIDER=fake`:

```bash
docker compose exec backend npm test
```

A live Razorpay test-mode payment in the browser can only be run after you add your own `RAZORPAY_*` test keys to `.env` and recreate the backend. Real email delivery requires your own SMTP credentials; in development, check captured messages in Mailpit instead.

## Production deployment

Production uses a separate Compose project (`jerlia-prod`), separate named volumes (`jerlia_prod_db_data` and `jerlia_prod_uploads`), built images with no source bind mounts, and only the frontend published on port `8080`. The PostgreSQL and backend ports are never published.

- **Frontend container:** built React app served by unprivileged Nginx on port `8080`. It proxies `/api/`, `/uploads/`, `/robots.txt`, and `/sitemap.xml` to the backend on the same origin, falls back to `index.html` for client-side routes, and sends security headers, gzip, and cache headers.
- **Backend container:** runs as the non-root `node` user. On start it validates production secrets, runs `prisma migrate deploy`, ensures the required **Rings** category exists (it never creates sample products), and starts the API.
- **Database container:** PostgreSQL 16 with its data in `jerlia_prod_db_data`.
- All services use restart policies, healthchecks, and JSON log rotation (`10m`, 3 files).

### 1. Prerequisites

- A Linux server (or local machine for a test run) with Docker Engine and Docker Compose v2.24+.
- Git, and a domain name pointing to the server if you are going live with HTTPS.
- Firewall allowing ports `80` and `443` for HTTPS; port `8080` only for a plain-HTTP test.

### 2. Get the code

```bash
git clone <your-repo-url> jerlia
cd jerlia
```

### 3. Create `.env.production`

```bash
cp .env.production.example .env.production
```

Generate strong, URL-safe secrets (do not reuse the development password `jerlia_dev_password`):

```bash
openssl rand -hex 24   # run once for POSTGRES_PASSWORD, once for ADMIN_PASSWORD
```

Edit `.env.production`:

- `POSTGRES_PASSWORD`: the generated database password.
- `DATABASE_URL`: must use the same user, password, and database name, for example:
  `postgresql://jerlia:<POSTGRES_PASSWORD>@db:5432/jerlia?schema=public`
- `FRONTEND_URL`: the public site URL (`https://shop.example.com`). For a local HTTP test use `http://localhost:8080`.
- `SITE_URL`: optional; used for canonical URLs in `sitemap.xml` and `robots.txt` (defaults to `FRONTEND_URL`).
- `SITE_INDEXABLE` and `DEMO_MODE`: read from `.env.production` only (never from the development `.env`). Both are off when unset.
- Leave `ADMIN_EMAIL` and `ADMIN_PASSWORD` empty unless you are creating an admin (next steps).
- Keep `PAYMENT_PROVIDER=razorpay` (or unset). Production refuses `PAYMENT_PROVIDER=fake` at startup and never enables the fake provider.
- Optional Razorpay keys: `RAZORPAY_KEY_ID` (`rzp_test_...` or `rzp_live_...`), `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. Leave them empty to disable online checkout. With a live key the webhook secret is required, or the backend refuses to start. Never commit these values.
- Optional order email settings: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, and `STORE_ALERT_EMAIL`. Leave them empty to keep email delivery disabled (failed/queued emails remain visible in the admin order view for retry). If any SMTP value is set, `SMTP_HOST`, `SMTP_PORT`, and `MAIL_FROM` are required and `SMTP_USER`/`SMTP_PASSWORD` must be supplied as a pair. Never commit credentials.

`.env.production` is ignored by Git. The backend refuses to start if required values are missing, still contain placeholders, use the development password, or if the `DATABASE_URL` password does not match `POSTGRES_PASSWORD`.

### 4. Build and start

```bash
docker compose -f docker-compose.prod.yml up -d --build
```

Check the stack:

```bash
docker compose -f docker-compose.prod.yml ps
docker compose -f docker-compose.prod.yml logs -f backend
```

Open `http://<server>:8080` (or your HTTPS URL once configured below). The production database starts empty and contains only the required "Rings" category and the five draft policy pages created by migrations — do **not** run the development seed against it. Add your rings through the admin panel, then save the shipping fee and import duty (and the seller legal/tax details required for export invoices) in **Admin → Settings** before checkout can accept orders, and review the `[DRAFT - REVIEW WITH LAWYER]` policy pages in **Admin → Policies** before publishing.

### 5. Create the admin account

The admin panel is at `/admin/login` (for example `https://shop.example.com/admin/login`).

1. Set `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD` (at least 8 characters) in `.env.production`.
2. Run the one-off command:
   ```bash
   docker compose -f docker-compose.prod.yml run --rm backend npm run admin:create
   ```
   The script creates or updates that admin account and never prints the password.
3. Remove the `ADMIN_PASSWORD` value (leave both admin fields empty) from `.env.production`, then recreate the backend so the password is no longer in its runtime environment:
   ```bash
   docker compose -f docker-compose.prod.yml up -d --force-recreate backend
   ```

You can repeat these steps later to reset the admin password. Admin sessions last 8 hours by default (`ADMIN_SESSION_HOURS`).

### 6. HTTPS setup

Admin login sets a `Secure` cookie and the app should only be used over HTTPS in production. The Nginx container can terminate TLS itself, keeping a single proxy hop so rate limits see each visitor's real IP address.

1. Point your domain's DNS `A`/`AAAA` record at the server and allow ports `80` and `443` in the firewall.
2. Obtain certificates (example with Let's Encrypt certbot installed on the host):
   ```bash
   sudo certbot certonly --standalone -d shop.example.com
   ```
3. Copy the certificates into the ignored `deploy/https/certs/` directory and make them readable by the Nginx container user (UID `101`):
   ```bash
   mkdir -p deploy/https/certs
   sudo cp /etc/letsencrypt/live/shop.example.com/fullchain.pem deploy/https/certs/fullchain.pem
   sudo cp /etc/letsencrypt/live/shop.example.com/privkey.pem deploy/https/certs/privkey.pem
   sudo chown 101:101 deploy/https/certs/fullchain.pem deploy/https/certs/privkey.pem
   sudo chmod 644 deploy/https/certs/fullchain.pem
   sudo chmod 600 deploy/https/certs/privkey.pem
   ```
4. Set `FRONTEND_URL=https://shop.example.com` and `SITE_URL=https://shop.example.com` in `.env.production`, then start with the HTTPS overlay:
   ```bash
   docker compose -f docker-compose.prod.yml -f deploy/https/docker-compose.https.yml up -d --build
   ```
   The overlay publishes port `80` (redirects to HTTPS) and port `443` (TLS to the Nginx container) instead of `8080`. It enables TLS 1.2/1.3, HTTP/2, and HSTS.
5. Renew Let's Encrypt certificates before they expire and reload Nginx. For example, add a cron job or systemd timer that stops the frontend briefly for standalone renewal, copies the renewed files, and starts it again:
   ```bash
   docker compose -f docker-compose.prod.yml stop frontend
   sudo certbot renew --quiet
   sudo cp /etc/letsencrypt/live/shop.example.com/fullchain.pem deploy/https/certs/fullchain.pem
   sudo cp /etc/letsencrypt/live/shop.example.com/privkey.pem deploy/https/certs/privkey.pem
   sudo chown 101:101 deploy/https/certs/fullchain.pem deploy/https/certs/privkey.pem
   sudo chmod 644 deploy/https/certs/fullchain.pem
   sudo chmod 600 deploy/https/certs/privkey.pem
   docker compose -f docker-compose.prod.yml -f deploy/https/docker-compose.https.yml up -d frontend
   ```
   (If you prefer not to stop Nginx, use certbot's webroot or DNS challenge instead.)

If you use a CDN or cloud load balancer in front of the server, make sure it forwards the visitor IP in `X-Forwarded-For` and that your TLS setup still delivers requests directly to this Nginx container.

### 7. Updating to a new release

```bash
git pull
docker compose -f docker-compose.prod.yml up -d --build
```

(With HTTPS: add `-f deploy/https/docker-compose.https.yml` to every production command.)

The backend entrypoint applies new committed migrations automatically before serving traffic. Always take a backup first for releases that include risky changes.

### 8. Backups

Backups are written to `backups/<UTC timestamp>/` (ignored by Git) and contain a compressed custom-format PostgreSQL dump, an archive of uploaded images, and SHA-256 checksums. Copy backups off the server regularly.

```bash
bash scripts/backup.sh
```

Restore it to another location or server by copying the backup directory there (or restoring into a temporary database on the same server to verify it).

### 9. Restoring and rollback

**Test a database restore into a separate temporary database** (never touches production data):

```bash
bash scripts/restore.sh db backups/<timestamp>/db.dump jerlia_restore_test
```

Inspect the restored data if needed, then remove only that temporary database:

```bash
docker compose -f docker-compose.prod.yml exec -T db sh -c 'dropdb -U "$POSTGRES_USER" jerlia_restore_test'
```

**Verify uploaded images** by extracting the archive into a new empty directory (the production uploads volume is untouched):

```bash
bash scripts/restore.sh uploads backups/<timestamp>/uploads.tar.gz backups/uploads-check
```

**Full rollback to a previous release:**

1. Roll back the application code:
   ```bash
   git checkout <previous-good-commit>
   docker compose -f docker-compose.prod.yml up -d --build
   ```
2. If the release changed the database in a way the old code cannot read, restore the database backup taken before the deploy. This is destructive to current data and requires explicit confirmation. Stop the backend and frontend first:
   ```bash
   docker compose -f docker-compose.prod.yml stop backend frontend
   ALLOW_PRODUCTION_RESTORE=YES_RESTORE_PRODUCTION \
     bash scripts/restore.sh db backups/<timestamp>/db.dump jerlia --replace --production
   ```
3. If you also need to roll back uploaded images (for example an uploads archive taken before the deploy), replace the uploads volume contents with the backend stopped:
   ```bash
   docker compose -f docker-compose.prod.yml stop backend
   ALLOW_PRODUCTION_RESTORE=YES_RESTORE_PRODUCTION \
     bash scripts/restore.sh uploads-to-volume backups/<timestamp>/uploads.tar.gz
   ```
4. Start the stack again and check health:
   ```bash
   docker compose -f docker-compose.prod.yml up -d
   docker compose -f docker-compose.prod.yml ps
   ```

## Before launch

Replace every demo placeholder before announcing the store. The backend ships a launch check that connects to the database in `DATABASE_URL` and prints a PASS/FAIL list, exiting non-zero when anything fails:

```bash
# Development
docker compose exec backend npm run launch-check

# Production (the image contains only compiled code)
docker compose -f docker-compose.prod.yml exec backend npm run launch-check:prod
```

It checks that:

- no active product name starts with `DEMO`, no `ProductImage` or uploaded file is named `demo-shop-*`, and no active product still uses a bundled `/images/rings/*.svg` placeholder;
- the StoreSettings seller fields are all filled in, contain no `TEST` text, and the GSTIN / IEC / LUT reference are not test values;
- no policy page contains `DRAFT`, `REVIEW WITH LAWYER` or an unfilled `[ADD: ...]` gap, and the contact page has an email address;
- `PAYMENT_PROVIDER=razorpay` with `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` present, and the key id is a live one (values are never printed);
- `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`, `STORE_ALERT_EMAIL` and `TRACKING_LINK_SECRET` are present and `SITE_URL` is https;
- `ADMIN_PASSWORD` is no longer set (remove it after the admin account exists);
- the demo banner is off (`DEMO_MODE` is not `true`) and Google may list the site (`SITE_INDEXABLE=true`).

Run it against the production environment right before launch and fix every FAIL. The dev database is expected to fail on demo items.

## Security and SEO notes

- Nginx sends a strict Content-Security-Policy, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and HSTS headers; responses are gzipped; hashed assets are cached for a year, images/fonts for 30 days, uploads for 30 days, and HTML is never cached. The CSP allows only the Razorpay origins Standard Checkout actually uses (`checkout.razorpay.com` for `checkout.js`, `api.razorpay.com` for its iframe/API/JSONP, and `lumberjack.razorpay.com` for telemetry), plus inline styles and form posts required by the checkout widget; all other directives stay locked down.
- `SITE_INDEXABLE` controls search engines. While it is off, `robots.txt` blocks the whole site and the app adds a `noindex` tag. `index.html` must not contain a robots tag itself, because Google may skip a page that starts as `noindex`.
- `/admin`, `/cart`, `/checkout`, `/track` and `/order-confirmation/*` send `X-Robots-Tag: noindex, nofollow`, set a `noindex` robots meta tag client-side, and are disallowed in `robots.txt`.
- `/sitemap.xml` is generated from active rings only; `/robots.txt` lists it.
- Express trusts exactly one proxy hop (the bundled Nginx container), so login and order rate limits use the visitor's address forwarded by Nginx.
- Login is rate-limited to 5 failed attempts per 15 minutes per IP; order creation is limited to 10 attempts per 10 minutes per IP.
- Uploads are limited to 5 MB for images (JPG, PNG, WebP) and 15 MB for hero MP4 videos by the API, with 16 MB request bodies allowed by Nginx. A hero video requires a poster image.
- The backend and database are only reachable on the internal Compose network; application containers run as non-root users.

## Rules and conventions

- Prices are integers in USD cents — never floats.
- API input is validated with Zod.
- Secrets live in `.env` / `.env.production`; only `.env.example` and `.env.production.example` are committed.
- All source files are UTF-8 without a BOM.
- CI (`.github/workflows/ci.yml`) builds the frontend and backend and runs backend tests on every push.
