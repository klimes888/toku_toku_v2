# toku_toku_v2

Minimal SaaS monorepo scaffold built with `pnpm`, `turbo`, `Next.js`, `Payload CMS`, `PostgreSQL`, and `TypeScript`.

`apps/server` uses the current Payload-compatible stable Next.js line (`15.4.11`) rather than the newest overall Next major, because Payload's official compatibility matrix does not currently target stable Next 16.

## Structure

```text
apps/
  app/        Next.js frontend
  crawler/    Node.js worker service
  server/     Payload CMS + admin + API
packages/
  config/     shared tsconfig and ESLint presets
  database/   database helpers
  types/      shared DTOs
  ui/         shared React components
  utils/      common utilities
docker/
  app.Dockerfile
  crawler.Dockerfile
  server.Dockerfile
```

## Commands

- `pnpm install`
- `pnpm db:up`
- `pnpm db:down`
- `pnpm dev`
- `pnpm dev:crawler`
- `pnpm build`
- `pnpm lint`

## Tailwind CSS

This repo uses Tailwind CSS v4 with the official PostCSS plugin.

- Root dependencies: `tailwindcss`, `@tailwindcss/postcss`, `postcss`
- App config files:
  - [apps/app/postcss.config.mjs](/Users/taeheekim/Desktop/Project/toku_toku_v2/apps/app/postcss.config.mjs)
  - [apps/server/postcss.config.mjs](/Users/taeheekim/Desktop/Project/toku_toku_v2/apps/server/postcss.config.mjs)
- Global styles:
  - [apps/app/src/app/globals.css](/Users/taeheekim/Desktop/Project/toku_toku_v2/apps/app/src/app/globals.css)
  - [apps/server/src/app/globals.css](/Users/taeheekim/Desktop/Project/toku_toku_v2/apps/server/src/app/globals.css)

`packages/ui` classes are explicitly included with `@source` so shared workspace components are scanned correctly.

## Environment

Copy [.env.example](/Users/taeheekim/Desktop/Project/toku_toku_v2/.env.example) into app-specific `.env.local` files as needed.

- `apps/app/.env.local`
  - `NEXT_PUBLIC_APP_URL`
  - `NEXT_PUBLIC_SERVER_URL`
- `apps/server/.env.local`
  - `DATABASE_URL`
  - `PAYLOAD_SECRET`
  - `NEXT_PUBLIC_SERVER_URL`

For local development with Docker Postgres, use:

- `DATABASE_URL=postgres://postgres:postgres@localhost:5434/toku_toku`

## PostgreSQL

Local PostgreSQL is provided through [compose.yaml](/Users/taeheekim/Desktop/Project/toku_toku_v2/compose.yaml).

- Container: `toku-toku-postgres`
- Host port: `5434`
- Container port: `5432`
- Database: `toku_toku`
- Username: `postgres`
- Password: `postgres`

Start and stop commands:

- `pnpm db:up`
- `pnpm db:ps`
- `pnpm db:logs`
- `pnpm db:down`

`apps/server` connects to this database via `localhost:5434` when running on the host with `pnpm dev`.

## Notes

- `apps/server` is a dedicated Next.js app that hosts Payload's admin, REST API, and GraphQL API.
- `pnpm dev` starts the frontend, Payload server, and shared package watchers.
- `pnpm dev:crawler` starts the worker separately.
- Shared packages are built on install so `pnpm dev` can consume them immediately.
- Multi-tenant isolation is implemented with `tenant_id` access rules in Payload collections.
