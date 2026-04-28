# AI Translation Pipeline

`apps/ai` is currently a script-driven batch runner.
It is not a background queue worker.

## Current Scope

Implemented job:

- `categories`
- `categorize`
- `menu-content`
- `store-content`

Planned later:

- `stores`
- `menus`
- `reviews`

## Categorization Pipeline

`categorize` is separate from the existing `categories` translation job.

- input: `crawler/outputs/dataization/<store>`
- output: `apps/ai/outputs/categorization/<store>`
- purpose: taxonomy classification results only

generated files:

- `store_categories.ai.json`
- `menu_categories.ai.json`
- `seat_categories.json`
- `categorization.meta.json`

seat classification is deterministic from normalized `seat.type`.
store and menu classification use the configured LLM provider.

run example:

```bash
pnpm --filter @toku/ai run start:categorize --provider openai
pnpm --filter @toku/ai run start:categorize --dry-run
pnpm --filter @toku/ai run start:categorize --store 0004_store_40067345
```

range can also be configured in `apps/ai/src/config` through env-backed values:

- `CATEGORIZE_START`
- `CATEGORIZE_END`

rules:

- `start=0` means start from the first store
- `end=0` means no upper limit
- CLI `--start/--end` overrides config

## Store Content Pipeline

`store-content` generates and translates store-facing content.

- input:
  - `crawler/outputs/dataization/<store>/store.payload.json`
  - `menu_groups.payload.json`
  - `menus.payload.json`
  - `payments.payload.json`
  - `ratings.payload.json`
  - optional `apps/ai/outputs/categorization/<store>/store_categories.ai.json`
- output:
  - `apps/ai/outputs/translation/<store>/store_content.ai.json`

behavior:

- generate `descript.ja`
- generate `summary.ja`
- translate `name.ja` to `en`, `ko`
- translate generated `descript.ja` and `summary.ja` to `en`, `ko`
- translate `address.ja` to `en`, `ko`

range config:

- `STORE_CONTENT_START`
- `STORE_CONTENT_END`

rules:

- `start=0` means start from the first store
- `end=0` means no upper limit

run example:

```bash
pnpm --filter @toku/ai run start:store-content --provider openai
pnpm --filter @toku/ai run start:store-content --dry-run --store 0004_store_40067345
```

## Menu Content Pipeline

`menu-content` rewrites Japanese menu text into factual Japanese first, then translates it into English and Korean.

- input:
  - `crawler/outputs/dataization/<store>/menu_groups.payload.json`
  - `crawler/outputs/dataization/<store>/menus.payload.json`
- output:
  - `apps/ai/outputs/translation/<store>/menu_groups.ai.json`
  - `apps/ai/outputs/translation/<store>/menus.ai.json`
  - `apps/ai/outputs/translation/<store>/menus.meta.json`

behavior:

- rewrite non-empty `title.ja` for menus into compact factual `ja`
- rewrite non-empty `description.ja` for menus into compact factual `ja`
- rewrite non-empty `name.ja` for menu groups into compact factual `ja`
- rewrite non-empty `description.ja` for menu groups into compact factual `ja`
- translate rewritten `ja` fields to `en`, `ko`
- ignore blank title, name, and description fields without synthesizing replacements
- preserve the original source text in `source_ja` for each rewritten field

range config:

- `MENU_CONTENT_START`
- `MENU_CONTENT_END`

model config:

- `MENU_CONTENT_REWRITE_MODEL`
- `MENU_CONTENT_TRANSLATE_MODEL`

run example:

```bash
pnpm --filter @toku/ai run start:menu-content --provider openai
pnpm --filter @toku/ai run start:menu-content --dry-run --store 0004_store_40067345
pnpm --filter @toku/ai run start:menu-content --store 0004_store_40067345 --concurrency 4
```

## Execution Model

Current execution is manual CLI batch processing.

- A single command starts one process
- The process fetches source documents
- It sends translation requests to LocalAI
- It updates Payload documents directly
- The process exits when the batch finishes

There is currently:

- no queue
- no background daemon
- no intermediate persistence layer for translation jobs
- no retry layer yet

## Pipeline Structure

The translation pipeline is split into reusable layers.

### 1. Job Config

Each resource defines a job config.

Current example:

- `apps/ai/src/jobs/categories.job.ts`

It defines:

- how to fetch documents
- how to build translation tasks
- how to merge translated results
- how to persist updates

### 2. Prompt Profile Layer

Prompt behavior is controlled by profile, not by hardcoded worker logic.

Current profiles live in:

- `packages/ai/src/translation/prompt-profiles.ts`

Examples:

- `taxonomy-label`
- `plain-description`
- `classic-humorous-menu`
- `store-summary`

This is important because future jobs like store and menu translation may require different tone and style.

### 3. Translation Service

`packages/ai/src/translation/service.ts`

This layer:

- builds messages from prompt profile
- calls LocalAI
- parses JSON responses

### 4. Translation Runner

`packages/ai/src/translation/runner.ts`

This layer:

- fetches documents in batches
- applies `start` / `end`
- skips already translated records when possible
- translates tasks
- merges results
- persists updates
- returns a summary

## Categories Job

Current categories translation behavior:

- source collection: `categories`
- source fields:
  - `title.ja`
  - `descript.ja`
- target locales:
  - `en`
  - `ko`

Prompt mapping:

- `title` -> `taxonomy-label`
- `descript` -> `plain-description`

Context currently passed to the model:

- `slug`
- `full_path`

## Batch and Concurrency

Current default values for `categories`:

- `batchSize = 100`
- `concurrency = 10`

Meaning:

- up to 100 categories are fetched per batch
- up to 10 category documents are translated at the same time

Within one document, translation tasks are still processed sequentially.

## Environment Variables

Required or expected values:

- `LOCALAI_URL`
- `TRANSLATE_MODEL`
- `PAYLOAD_API_URL`
- `PAYLOAD_API_TOKEN`
- `BATCH_SIZE`

Current defaults are defined in:

- `apps/ai/src/config/env.ts`

## Commands

Generic entry:

```bash
pnpm --filter @toku/ai run start:trans categories
```

Useful variants:

```bash
pnpm --filter @toku/ai run start:trans categories --dry-run
pnpm --filter @toku/ai run start:trans categories --start 0 --end 100
pnpm --filter @toku/ai run start:trans categories --batch-size 100 --concurrency 10
pnpm --filter @toku/ai run start:trans categories --force
```

## Important Notes

### `start` and `end`

- `start` is zero-based
- `end` is exclusive in the current implementation

Example:

- `--start 0 --end 10` means items `0..9`

### `force`

If `--force` is not used:

- fully translated records are skipped

If `--force` is used:

- records are translated again even when target locales already exist

### Dry Run

If `--dry-run` is used:

- translation and merge still run
- persistence is skipped

## Current Limitations

- no background worker model
- no job queue
- no retry policy yet
- no per-item detailed error report yet
- no shared progress log storage
- `categories` currently uses Payload REST API directly
- `stores` and `menus` jobs are not implemented yet

## Next Intended Expansion

Recommended order:

1. stabilize `categories`
2. add `stores` translation job
3. add `menus` translation job
4. add retries and richer execution reporting
