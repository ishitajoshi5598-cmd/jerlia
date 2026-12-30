# AGENTS.md — Aaveri Jewellery E-commerce

## Project overview
- Brand: **Aaveri** (jewellery e-commerce)
- Currency: **USD** (prices in dollars)
- Catalog scope: **rings, wedding rings, necklaces and earrings**. The rules for each category live in `backend/src/lib/categories.ts` and `frontend/src/lib/categories.ts`.
- No Shopify or any other hosted store platform.

## Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS + React Router (`frontend/`)
- **Backend:** Node.js + Express + TypeScript + Prisma (`backend/`)
- **Database:** PostgreSQL
- **Runtime:** Docker Compose (frontend, backend, db)

## Folder structure
```
/
├── AGENTS.md
├── README.md
├── docker-compose.yml
├── .env                # local secrets (not committed)
├── .env.example        # template for required env vars
├── .gitignore
├── .dockerignore
├── frontend/
│   ├── Dockerfile
│   ├── package.json
│   ├── vite.config.ts
│   ├── index.html
│   ├── tsconfig*.json
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── pages/
│       └── components/
└── backend/
    ├── Dockerfile
    ├── package.json
    ├── tsconfig.json
    ├── prisma/
    │   └── schema.prisma
    └── src/
        ├── index.ts
        ├── routes/
        └── lib/
```

## Rules
- **Store prices as integers in the smallest currency unit, never as floats.** (For USD, store cents as integers.)
- **Validate all API input with Zod.**
- **Keep secrets in `.env`, never in code.** Commit only `.env.example`.
- **Use small reusable components and no unused dependencies.**
- **Save every source file as UTF-8 without a BOM (byte order mark).** A BOM breaks the Prisma schema and other tooling.
- **Build only what each prompt asks for.** Do not add features, pages, or infrastructure beyond the current request.
- **After each completed prompt:** run the build and tests, check that no secrets are staged, commit with a clear message, and push to GitHub if a remote exists. Never force push.

## Frontend change verification
- A passing build is not enough. After every frontend change, restart the frontend container if a config file changed, then check that http://localhost:5173 and /src/index.css return 200, that every image path used in the code exists, and that the latest frontend logs have no errors.
