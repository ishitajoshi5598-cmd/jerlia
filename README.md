# Jerlia — Jewellery E-commerce

Jerlia is a fine-ring e-commerce store. Prices are stored as integer cents (USD), the catalog currently covers rings only, and payments are cash on delivery.

## Stack

- **Frontend:** React + Vite + TypeScript + Tailwind CSS + React Router (`frontend/`)
- **Backend:** Node.js + Express + TypeScript + Prisma (`backend/`)
- **Database:** PostgreSQL 16
- **Development:** Docker Compose with hot reload (`docker-compose.yml`, project `website`, frontend on `http://localhost:5173`, API on `http://localhost:4000`)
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
- Leave `ADMIN_EMAIL` and `ADMIN_PASSWORD` empty unless you are creating an admin (next steps).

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

Open `http://<server>:8080` (or your HTTPS URL once configured below). The production database starts empty and contains only the required "Rings" category — do **not** run the development seed against it. Add your rings through the admin panel.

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

## Security and SEO notes

- Nginx sends a strict Content-Security-Policy, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and HSTS headers; responses are gzipped; hashed assets are cached for a year, images/fonts for 30 days, uploads for 30 days, and HTML is never cached.
- `/admin`, `/cart`, `/checkout`, and `/order-confirmation/*` send `X-Robots-Tag: noindex, nofollow`, set a `noindex` robots meta tag client-side, and are disallowed in `robots.txt`.
- `/sitemap.xml` is generated from active rings only; `/robots.txt` lists it.
- Express trusts exactly one proxy hop (the bundled Nginx container), so login and order rate limits use the visitor's address forwarded by Nginx.
- Login is rate-limited to 5 failed attempts per 15 minutes per IP; order creation is limited to 10 attempts per 10 minutes per IP.
- Uploads are limited to 5 MB (JPG, PNG, WebP) by the API and 6 MB request bodies by Nginx.
- The backend and database are only reachable on the internal Compose network; application containers run as non-root users.

## Rules and conventions

- Prices are integers in USD cents — never floats.
- API input is validated with Zod.
- Secrets live in `.env` / `.env.production`; only `.env.example` and `.env.production.example` are committed.
- All source files are UTF-8 without a BOM.
- CI (`.github/workflows/ci.yml`) builds the frontend and backend and runs backend tests on every push.
