# Toku Toku Crawler

Python crawler utilities for collecting store data.

## Setup

From the repository root:

```sh
pnpm crawler:setup
```

This creates `venv/` at the repository root and installs `crawler/requirements.txt`.

## List Up Tabelog Stores

Run the list-up crawler from the repository root:

```sh
pnpm crawler:list-up-store
```

For a quick no-network smoke test:

```sh
pnpm crawler:list-up-store -- --max-pages 0
```

Direct Python execution is also supported:

```sh
./venv/bin/python crawler/src/list-up-store/start.py
```

Outputs are written under:

```text
crawler/outputs/list-up-store/tabelog/
```
