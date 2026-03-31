# AI Architecture

## Goal

Keep crawling, embedding generation, and recommendation delivery as separate concerns:

- `apps/crawler` owns data collection
- `apps/ai-worker` owns AI enrichment
- `apps/server` owns read APIs and admin workflows

## Initial runtime layout

```text
crawler -> postgres(raw data) -> ai-worker -> localai -> postgres(vectors) -> server/api
```

## Suggested database shape

Start with a dedicated table for embedding snapshots.

```sql
create table store_embeddings (
  id text primary key,
  tenant_id text not null,
  store_id text not null unique,
  source text not null default 'store',
  model text not null,
  content_hash text not null,
  embedding vector(384) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

Recommended indexes:

- `unique (store_id, model)`
- `ivfflat (embedding vector_cosine_ops)` after enough rows exist
- `btree (tenant_id)`

## Worker responsibilities

`apps/ai-worker` should stay focused on one batch job:

1. Find stores that were newly crawled or changed
2. Build one embedding document per store from metadata and recent reviews
3. Skip rows whose `content_hash` did not change
4. Request embeddings from LocalAI
5. Upsert into `store_embeddings`

## Next step

Replace the in-memory repository in [apps/ai-worker/src/index.ts](/Users/day.kim/Desktop/勉強/toku_toku_v2/apps/ai-worker/src/index.ts) with a real repository that writes to PostgreSQL or through Payload's local API.
