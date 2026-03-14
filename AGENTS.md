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
