# Jerlia — Jewellery E-commerce

A minimal jewellery e-commerce skeleton (brand: **Jerlia**, currency: **USD**). Currently sells **rings only**.

## Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS + React Router (`frontend/`, port 5173)
- **Backend:** Node.js + Express + TypeScript + Prisma (`backend/`, port 4000)
- **Database:** PostgreSQL (bound to `127.0.0.1:5432` on the host)
- **Orchestration:** Docker Compose

## Folder structure
```
/
├── .github/workflows/ci.yml   # CI: builds frontend/backend and runs tests if present
├── AGENTS.md                  # project rules and conventions
├── README.md
├── docker-compose.yml
├── .env.example               # env template (commit this)
├── .env                       # local secrets (DO NOT COMMIT)
├── .gitignore
├── .dockerignore
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── index.html
│   ├── tsconfig.json
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── vite-env.d.ts
│       ├── pages/
│       │   └── HomePage.tsx
│       └── components/
│           └── StatusCard.tsx
└── backend/
    ├── Dockerfile
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── prisma/
    │   └── schema.prisma      # commit schema; migrations/seed will be added later
    └── src/
        ├── index.ts
        ├── lib/prisma.ts
        └── routes/health.ts
```

## Prerequisites
- Docker Desktop (or Docker Engine + Compose)
- Git

## Run from a fresh clone

1. Clone the repository and enter it:
   ```bash
   git clone <your-repo-url>
   cd <repo-folder>
   ```
2. Create your local env file from the template:
   ```bash
   # PowerShell
   Copy-Item .env.example .env
   # macOS/Linux
   cp .env.example .env
   ```
   Review `.env` and adjust values if needed. Never commit `.env`.
3. Build and start the stack:
   ```bash
   docker compose up --build -d
   ```
4. Confirm it's running:
   - Frontend: http://localhost:5173
   - Backend health (includes DB check): http://localhost:4000/api/health

The backend container runs `prisma generate` and `prisma migrate deploy` on startup (see `docker-compose.yml`), so committed migrations are applied automatically.

## Migrations and seed data
Run migrations and seed from a fresh clone (after `docker compose up --build -d`):
```bash
# apply migrations (also runs automatically on backend startup)
docker compose exec backend npx prisma migrate deploy

# seed sample data (idempotent - safe to run multiple times)
docker compose exec backend npm run prisma:seed
```

To create a new migration during development (after changing `prisma/schema.prisma`):
```bash
docker compose exec backend npx prisma migrate dev --name <migration_name>
```

Commit Prisma migrations, seed files, and sample images to the repository. Do not commit database data, backups, or admin-uploaded images.

## Useful commands
```bash
docker compose up --build -d      # build and start
docker compose logs -f backend    # follow backend logs
docker compose logs -f frontend   # follow frontend logs
docker compose down               # stop containers (keeps DB volume)
docker compose down -v            # stop and remove volumes (wipes DB data)
```

## Notes
- Prices are stored as integers in the smallest currency unit (USD cents). Never floats.
- Secrets live in `.env` (not committed). See `.env.example`.
- Hot reload is enabled for both apps; file polling is on for Windows compatibility.
- `node_modules` are kept inside containers via named volumes (not overwritten by bind mounts).
- CI (GitHub Actions) builds frontend and backend and runs tests where they exist on every push.
