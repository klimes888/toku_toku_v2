import { runCategoriesWorker } from "./workers/categories.worker";
import { runEmbeddingWorker } from "./workers/embedding.worker";
import { runTranslateWorker } from "./workers/translate.worker";

type WorkerName = "categories" | "embed" | "trans";

const workerNames: WorkerName[] = ["trans", "embed", "categories"];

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

  const result = await runWorker(workerName);

  console.log(result);
}

async function runWorker(workerName: WorkerName) {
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

    case "categories":
      return runCategoriesWorker([
        {
          id: 1,
          name: "テスト居酒屋",
          description: "日本酒と焼き鳥が人気のカジュアルな居酒屋",
        },
      ]);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
