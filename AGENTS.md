# Repository Guidelines

## Project Structure & Module Organization
This repository is currently uninitialized: it contains Git metadata only and no committed source tree yet. As work starts, keep the layout simple and predictable:

- `src/` for application code
- `tests/` for automated tests that mirror `src/`
- `assets/` for static files
- `docs/` for design notes, architecture decisions, and onboarding material

Keep modules small and organized by feature. Example: `src/crawler/google.py` with corresponding tests in `tests/crawler/test_google.py`.

## Build, Test, and Development Commands
No build or test tooling is configured yet. When adding the first runnable code, expose the common workflow from the repository root and document it here. Prefer a small, stable command set such as:

- `make setup` to install dependencies
- `make test` to run the full test suite
- `make lint` to run formatters and linters
- `make dev` to start the local development entry point

If `make` is not used, provide equivalent `npm`, `pytest`, or shell commands in the root README and keep them consistent across environments.

## Coding Style & Naming Conventions
Use clear, descriptive names and keep filenames aligned with their purpose. Default conventions for new code:

- Directories and scripts: lowercase with hyphens or underscores
- Python modules: `snake_case`
- Markdown docs: lowercase hyphenated names

Use ASCII by default. Adopt one formatter and one linter per language as soon as tooling is introduced, and run them before opening a pull request.

## Testing Guidelines
Every new feature or bug fix should include automated tests where practical. Mirror the source layout under `tests/` and name tests after the behavior they cover, such as `test_fetch_retries_on_timeout`. Keep fast unit tests separate from slower integration tests.

## Commit & Pull Request Guidelines
There is no commit history yet, so establish the convention now: use short, imperative commit messages such as `Add crawler retry logic`. Keep each commit focused on one change.

Pull requests should include:

- A brief description of what changed and why
- Linked issue or task reference when available
- Test evidence for the change
- Screenshots or sample output when UI or CLI behavior changes

## Security & Configuration Tips
Do not commit secrets, API keys, or local `.env` files. Add environment-specific configuration to ignored files and document required variables in `docs/` or the root README.

## AI Pipeline Notes
Use these notes when working on `apps/ai` menu or translation tasks.

- Current runnable AI workers are `categories`, `categorize`, `store-content`, `menu-content`, `embed`, and `trans` in `apps/ai/src/index.ts`.
- `store-content` reads `crawler/outputs/dataization/<store>/store.payload.json`, `menu_groups.payload.json`, `menus.payload.json`, `payments.payload.json`, and `ratings.payload.json`.
- `store-content` uses menu and menu group data only as context for generating store-level copy, not for translating each menu item.
- `store-content` outputs only `apps/ai/outputs/translation/<store>/store_content.ai.json`.
- `store-content` does not update the source payload JSON files.
- `store-content` also does not currently skip existing outputs; reruns overwrite generated output.
- `--force` is parsed by the CLI, but the current `store-content` pipeline does not use it for skip logic.
- Existing reusable translation infrastructure lives in `packages/ai/src/translation/service.ts` and `packages/ai/src/translation/runner.ts`.
- The current reusable runner pattern is job-config based, and that is the preferred shape for any future menu translation pipeline.
- The prompt profile `factual-menu` exists for menu translation that stays accurate but avoids stiff literal menu labels.
- `menu-content` uses a custom pipeline and service layer instead of the generic translation runner because it performs a two-step flow: Japanese rewrite first, then translation.
- `menu-content` already processes both `menus` and `menu_groups`; it is not a menus-only pipeline.
- AI worker runs now append terminal logs to `apps/ai/outputs/log.md`.
- `categories`, `categorize`, `store-content`, and `menu-content` should log run start, per-store progress, dry-run snapshots, completion counts, and per-store failures with reasons.
- `BATCH_SIZE` in `apps/ai/.env` is now used as the outer store-level batch size for `categories`, `categorize`, `store-content`, and `menu-content`.
- Batch processing means store units run in bounded `Promise.all` groups, while menu-level rewrite/translation concurrency remains controlled separately by the worker `concurrency` setting.
- `packages/ai/src/openai-client.ts` now contains shared OpenAI retry and process-wide rate limiting behavior; new OpenAI-backed AI flows should reuse that client instead of implementing ad hoc fetch logic.

## Menu Translation Task Notes
When the task is to rewrite `ja` first and then translate to `ko` and `en`, assume the following unless a newer implementation changes it:

- Target input files are `crawler/outputs/dataization/*_store_*/menus.payload.json` and `menu_groups.payload.json`.
- Menu items use `title` and `description`.
- Menu groups use `name` and `description`, not `title`.
- The requested flow is implemented by `menu-content`.
- `menu-content` writes separate AI outputs under `apps/ai/outputs/translation/<store>/menus.ai.json`, `menu_groups.ai.json`, and `menus.meta.json`.
- The sequence is `ja` normalization or rewriting first, then `ko` and `en` translation from the rewritten `ja`.
- `menu-content` now rewrites and translates `menu_groups` first, then uses the rewritten group `name.ja` as context when processing each menu item.
- Rewriting should stay factual, compact, and information-first. Do not add marketing copy, hype, or unsupported ingredients or claims.
- Menu `title` and group `name` may use light menu-board-friendly charm when natural, including texture-forward wording already implied by the source.
- Menu `description` and group `description` should remain more factual and less playful than short labels.
- Blank `title`, `name`, and `description` fields are ignored. The pipeline does not synthesize replacements for blank fields.
- Blank fields are skipped before OpenAI calls, so missing `menu_groups.description.ja` or `menus.description.ja` should not consume request budget.
- Rewritten field outputs preserve the original Japanese source in `source_ja`.
- OpenAI `429 rate_limit_exceeded` responses are now retried with backoff, and requests are throttled process-wide to stay below the configured per-minute request ceiling.

## Data Snapshot
The following repository snapshot was confirmed during analysis and may be used as planning context until revalidated:

- `crawler/outputs/dataization` currently contains 119 store directories.
- `menus.payload.json` currently contains 2,517 menu items.
- `menu_groups.payload.json` currently contains 328 menu groups.
- Menu titles are effectively always present in the current dataset.
- Menu descriptions are often missing: 1,787 of 2,517 menu items have empty `description.ja`.
- Menu group names are effectively always present in the current dataset.
- Menu group descriptions are often missing: 260 of 328 menu groups have empty `description.ja`.
- Because of that sparsity, menu translation work depends heavily on the rewrite policy for missing Japanese descriptions.

## Server Seed Notes
Use these notes when working on `apps/server` import or seed flows.

- Final merge between crawler data and AI outputs should happen in `apps/server/src/lib/importers/stores`, not directly in `apps/server/src/app/(payload)/admin/seed`.
- `apps/server/src/lib/importers/stores/merged-adapter.ts` is the current merge point for `crawler/outputs/dataization` plus `apps/ai/outputs`.
- `loadMergedStoreSeedUnit()` and `loadMergedStoreSeedUnits()` are the preferred entry points for store-level seed aggregation.
- The merged adapter treats crawler payloads as the raw base and AI outputs as enrichment overlays.
- Current store seed flow is `categories` -> `locationCategories` -> `stores` -> `storeMenus` -> `seatCategories`.
- `apps/server/src/app/(payload)/admin/seed/stores.ts` upserts `stores` from merged units and applies AI-enriched `name`, `descript`, `summary`, `address`, and store category slugs.
- `apps/server/src/app/(payload)/admin/seed/store-menus.ts` now reads merged units, so menu and menu-group localized text comes from AI outputs when present and falls back to dataization payloads otherwise.
- Menu category relationships are sourced from `apps/ai/outputs/categorization/<store>/menu_categories.ai.json` through the merged adapter and mapped by `menu.key`.
- Store category relationships are sourced from `apps/ai/outputs/categorization/<store>/store_categories.ai.json` through the merged adapter.
- Seed code should keep relationship resolution in the seed layer and keep file loading plus merge rules in the importer layer.
