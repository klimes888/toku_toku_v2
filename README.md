# toku_toku_v2

Minimal SaaS monorepo scaffold built with `pnpm`, `turbo`, `Next.js`, `Payload CMS`, `PostgreSQL`, and `TypeScript`.

`apps/server` uses the current Payload-compatible stable Next.js line (`15.4.11`) rather than the newest overall Next major, because Payload's official compatibility matrix does not currently target stable Next 16.

## Structure

```text
apps/
  app/        Next.js frontend
  ai-worker/  LocalAI embedding worker
  crawler/    Node.js worker service
  server/     Payload CMS + admin + API
packages/
  ai/         LocalAI client + embedding pipeline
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
- `pnpm minio:up`
- `pnpm minio:down`
- `pnpm minio:logs`
- `pnpm ai:up`
- `pnpm ai:logs`
- `pnpm dev:ai`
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
  - `S3_BUCKET`
  - `S3_REGION`
  - `S3_ACCESS_KEY`
  - `S3_SECRET_KEY`
  - `S3_ENDPOINT`
  - `S3_FORCE_PATH_STYLE`
  - `S3_PUBLIC_BASE_URL`
- `apps/ai-worker/.env.local` or shell env
  - `LOCALAI_BASE_URL`
  - `LOCALAI_EMBEDDING_MODEL`

For local development with Docker Postgres, use:

- `DATABASE_URL=postgres://postgres:postgres@localhost:5434/toku_toku`

## PostgreSQL

Local PostgreSQL and LocalAI are provided through [compose.yaml](/Users/day.kim/Desktop/勉強/toku_toku_v2/compose.yaml).

- Container: `toku-toku-postgres`
- Host port: `5434`
- Container port: `5432`
- Database: `toku_toku`
- Username: `postgres`
- Password: `postgres`
- `pgvector` extension is enabled on boot from `docker/postgres/init/01-pgvector.sql`

LocalAI settings:

- Container: `toku-toku-localai`
- Host port: `8080`
- Default embedding model: `bge-m3`
- Default translation model: `qwen2.5`
- Model configs: `docker/localai/models/*.yaml`

Start and stop commands:

- `pnpm db:up`
- `pnpm db:ps`
- `pnpm db:logs`
- `pnpm db:down`
- `pnpm ai:up`
- `pnpm ai:ps`
- `pnpm ai:logs`

MinIO settings:

- Container: `toku-toku-minio`
- API endpoint: `http://localhost:9000`
- Console: `http://localhost:9001`
- Access key: `minio`
- Secret key: `minio123`

Start and stop commands:

- `pnpm minio:up`
- `pnpm minio:ps`
- `pnpm minio:logs`
- `pnpm minio:down`

Suggested local S3-compatible env values:

- `S3_ENDPOINT=http://localhost:9000`
- `S3_REGION=ap-northeast-1`
- `S3_BUCKET=toku-toku-local`
- `S3_ACCESS_KEY=minio`
- `S3_SECRET_KEY=minio123`
- `S3_FORCE_PATH_STYLE=true`
- `S3_PUBLIC_BASE_URL=http://localhost:9000/toku-toku-local`

`apps/server` uses the Payload S3 storage plugin for the `images` upload collection.
If `S3_PUBLIC_BASE_URL` is omitted, Payload keeps serving files through its own file URLs and access control path.
If `S3_PUBLIC_BASE_URL` is set, uploaded image URLs point directly to the S3-compatible host.

`apps/server` connects to this database via `localhost:5434` when running on the host with `pnpm dev`.

`apps/ai-worker` connects to LocalAI via `http://localhost:8080` by default and sends OpenAI-compatible `/v1/embeddings` requests.

## AI Pipeline

The current recommendation pipeline is split into three responsibilities:

- `apps/crawler`: collect and normalize raw place and review data
- `apps/ai-worker`: build embedding documents and generate vectors through LocalAI
- `apps/server`: read vectors from PostgreSQL and expose similarity or recommendation APIs

Current worker flow:

1. Load crawler-owned store and review payloads
2. Build a compact embedding document per store
3. Hash document text to skip unchanged records
4. Request embeddings from LocalAI
5. Persist vectors into a repository layer

The repository in `apps/ai-worker/src/index.ts` is currently an in-memory example so the pipeline can run end-to-end. Replace it with a PostgreSQL or Payload-backed implementation when the embedding table is introduced.

## Notes

- `apps/server` is a dedicated Next.js app that hosts Payload's admin, REST API, and GraphQL API.
- `pnpm dev` starts the frontend, Payload server, and shared package watchers.
- `pnpm dev:crawler` starts the worker separately.
- Shared packages are built on install so `pnpm dev` can consume them immediately.
- Multi-tenant isolation is implemented with `tenant_id` access rules in Payload collections.
