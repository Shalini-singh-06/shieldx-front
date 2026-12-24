# ShieldX Frontend (`shieldx-front`)

Standalone React + Vite dashboard for the ShieldX security platform. This
repository contains only browser code: pages, components, hooks, API clients and
styling. It never imports backend, database or Prisma code and holds no secrets.

## Requirements

- Node.js 20.20.x (see `.nvmrc`)
- A running ShieldX control API (default `http://localhost:3000`)

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

The dev server runs on `http://localhost:5173` and proxies `/api/*` to
`VITE_API_BASE_URL`. All configuration is public `VITE_*` environment data.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server with API proxy |
| `npm run build` | Typecheck then production bundle in `dist/` |
| `npm run preview` | Serve the production bundle locally |
| `npm run typecheck` | TypeScript only |
| `npm test` | Vitest component tests |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |

## Deployment

`Dockerfile` builds the bundle and serves it with unprivileged nginx on port
8080; `nginx.conf` adds security headers, SPA fallback and `/healthz`.

## Backend

The API lives in the sibling `shieldx-node` repository. The frontend talks to it
only over HTTP with cookie sessions, the `x-api-version` header and CSRF tokens.
