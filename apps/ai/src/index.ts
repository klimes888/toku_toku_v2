import { runCategoriesWorker } from "./workers/categories.worker";
import { runBundleInputDataWorker } from "./workers/bundle-input-data.worker";
import { runBundleOutputsWorker } from "./workers/bundle-outputs.worker";
import { runCategorizationWorker } from "./workers/categorization.worker";
import { runEmbeddingWorker } from "./workers/embedding.worker";
import { runEvalStoresWorker } from "./workers/eval-stores.worker";
import { runInputDataWorker } from "./workers/input-data.worker";
import { runMenuContentWorker } from "./workers/menu-content.worker";
import { runPopularityWorker } from "./workers/popularity.worker";
import { runPostProcessEvalStoresWorker } from "./workers/post-process-eval-stores.worker";
import { runSnapshotDataWorker } from "./workers/snapshot-data.worker";
import { runStoreContentWorker } from "./workers/store-content.worker";
import { runTranslateWorker } from "./workers/translate.worker";
import type { LLMProvider, TranslationRunOptions } from "@repo/ai";
import type { CategorizationRunOptions } from "./types/categorization.types";
import type { MenuContentRunOptions } from "./types/menu-content.types";
import type { PopularityRunOptions } from "./types/popularity.types";
import type { StoreContentRunOptions } from "./types/store-content.types";
import { startRunLogger } from "./utils/run-logger";

type WorkerName =
  | "categories"
  | "bundle-input-data"
  | "bundle-outputs"
  | "categorize"
  | "embed"
  | "eval-stores"
  | "input-data"
  | "popularity"
  | "snapshot-data"
  | "menu-content"
  | "post-process-eval-stores"
  | "store-content"
  | "trans";

const workerNames: WorkerName[] = [
  "trans",
  "embed",
  "eval-stores",
  "post-process-eval-stores",
  "bundle-input-data",
  "bundle-outputs",
  "input-data",
  "snapshot-data",
  "categories",
  "categorize",
  "store-content",
  "menu-content",
  "popularity",
];

function parseWorkerName(value?: string): WorkerName {
  if (workerNames.includes(value as WorkerName)) {
    return value as WorkerName;
  }

  throw new Error(
    `Unknown AI worker "${value ?? ""}". Use one of: ${workerNames.join(", ")}`,
  );
}

async function main() {
  const workerName = parseWorkerName(process.argv[2] || process.env.AI_WORKER);
  const options = parseRunOptions(process.argv.slice(3));
  const logger = await startRunLogger({
    options,
    workerName,
  });

  try {
    const result = await runWorker(workerName, options);
    console.log("[ai] worker result", result);
  } catch (error) {
    console.error("[ai] worker failed", error);
    process.exitCode = 1;
  } finally {
    await logger.restore();
  }
}

function parseInteger(value: string, flag: string): number {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`Invalid value for ${flag}: ${value}`);
  }

  return parsed;
}

function parseRunOptions(
  args: string[],
): TranslationRunOptions &
  CategorizationRunOptions &
  StoreContentRunOptions &
  MenuContentRunOptions &
  PopularityRunOptions {
  const options: TranslationRunOptions &
    CategorizationRunOptions &
    StoreContentRunOptions &
    MenuContentRunOptions &
    PopularityRunOptions = {};

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--dry-run") {
      options.dryRun = true;
      continue;
    }

    if (arg === "--force") {
      options.force = true;
      continue;
    }

    if (arg === "--ai-enabled" || arg === "--ai-disabled") {
      options.aiEnabled = arg === "--ai-enabled";
      continue;
    }

    const next = args[index + 1];

    if (!next) {
      throw new Error(`Missing value for ${arg}`);
    }

    if (arg === "--start") {
      options.start = parseInteger(next, arg);
      index += 1;
      continue;
    }

    if (arg === "--end") {
      options.end = parseInteger(next, arg);
      index += 1;
      continue;
    }

    if (arg === "--batch-size") {
      options.batchSize = parseInteger(next, arg);
      index += 1;
      continue;
    }

    if (arg === "--concurrency") {
      options.concurrency = parseInteger(next, arg);
      index += 1;
      continue;
    }

    if (arg === "--request-batch-size") {
      options.requestBatchSize = parseInteger(next, arg);
      index += 1;
      continue;
    }

    if (arg === "--provider") {
      if (next !== "localai" && next !== "openai") {
        throw new Error(`Invalid value for ${arg}: ${next}`);
      }

      options.provider = next as LLMProvider;
      index += 1;
      continue;
    }

    if (arg === "--store" || arg === "--store-dir") {
      options.storeDirNames = [...(options.storeDirNames ?? []), next];
      index += 1;
      continue;
    }

    if (arg === "--bundle-key") {
      (options as typeof options & { bundleKey?: string }).bundleKey = next;
      index += 1;
      continue;
    }

    throw new Error(`Unknown option: ${arg}`);
  }

  return options;
}

async function runWorker(
  workerName: WorkerName,
  options: TranslationRunOptions &
    CategorizationRunOptions &
    StoreContentRunOptions &
    MenuContentRunOptions &
    PopularityRunOptions,
) {
  switch (workerName) {
    case "trans":
      return runTranslateWorker([
        {
          id: 1,
          title: "こんにちは",
          content: "これはテストです",
        },
      ]);

    case "embed":
      return runEmbeddingWorker([
        {
          id: 1,
          text: "Small izakaya with good sake and casual atmosphere.",
        },
      ]);

    case "eval-stores":
      return runEvalStoresWorker(options);

    case "post-process-eval-stores":
      return runPostProcessEvalStoresWorker(options);

    case "input-data":
      return runInputDataWorker(options);

    case "bundle-input-data":
      return runBundleInputDataWorker(options);

    case "bundle-outputs":
      return runBundleOutputsWorker(options as { bundleKey?: string });

    case "snapshot-data":
      return runSnapshotDataWorker(options);

    case "categories":
      return runCategoriesWorker(options);

    case "categorize":
      return runCategorizationWorker(options);

    case "store-content":
      return runStoreContentWorker(options);

    case "menu-content":
      return runMenuContentWorker(options);

    case "popularity":
      return runPopularityWorker(options);
  }
}

main().catch((error) => {
  console.error("[ai] fatal error", error);
  process.exitCode = 1;
});
