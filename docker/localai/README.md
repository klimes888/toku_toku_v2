# LocalAI Notes

## Current Wiring

`apps/ai/.env`

- `TRANSLATE_MODEL=qwen2.5`

`compose.ai.yaml`

- runs LocalAI on `http://localhost:8080`
- mounts model definitions from `./docker/localai/models`

`docker/localai/models/qwen2.5.yaml`

- maps model id `qwen2.5`
- uses `backend: llama-cpp`
- loads `qwen2.5-0.5b-instruct-q5_k_m.gguf`

## What The Error Means

If LocalAI logs this:

```txt
backend not found: llama-cpp
```

the request path is already correct, but the running LocalAI image does not provide the
`llama-cpp` backend required by the mounted model config.

This is not an `apps/ai` translation pipeline bug.

## Verification Flow

1. `apps/ai` sends `model: qwen2.5`
2. LocalAI resolves that to `docker/localai/models/qwen2.5.yaml`
3. That model requires `backend: llama-cpp`
4. The current LocalAI runtime cannot load that backend
5. The request fails before inference starts

## Current Repo-Level Conclusion

The repo is internally consistent on model id:

- `apps/ai/.env` uses `qwen2.5`
- `apps/ai/src/config/env.ts` defaults to `qwen2.5`
- `docker/localai/models/qwen2.5.yaml` defines `name: qwen2.5`

The mismatch is between:

- LocalAI container runtime capabilities
- model backend requirement in the YAML

## What Must Be True For This To Work

One of these must be true:

1. The LocalAI image must include `llama-cpp`
2. The model definition must use a backend that the running image actually supports

Because the current model file is GGUF-based, `llama-cpp` is the expected backend.
