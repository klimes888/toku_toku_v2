type RunMode = "trans" | "embed" | "categories";

const mode = process.argv[2] as RunMode | undefined;

function assertMode(value: string | undefined): asserts value is RunMode {
  if (value === "trans" || value === "embed" || value === "categories") {
    return;
  }

  throw new Error("Unknown AI mode. Use one of: trans, embed, categories.");
}

async function runTranslate() {
  const { runTranslateWorker } = await import("./workers/translate.worker");

  const data = [
    {
      id: 1,
      title: "こんにちは",
      content: "これはテストです",
    },
  ];

  const result = await runTranslateWorker(data);

  console.log("[ai] mode=trans");
  console.log(JSON.stringify(result, null, 2));
}

async function runEmbedding() {
  console.log("[ai] mode=embed");
  console.log(
    "Embedding flow is not implemented yet. Add logic in src/workers/embedding.worker.ts.",
  );
}

async function runCategories() {
  console.log("[ai] mode=categories");
  console.log(
    "Categories flow is not implemented yet. Add logic in src/workers/preprocess.worker.ts or a dedicated categories worker.",
  );
}

async function main() {
  assertMode(mode);

  switch (mode) {
    case "trans":
      await runTranslate();
      return;
    case "embed":
      await runEmbedding();
      return;
    case "categories":
      await runCategories();
      return;
  }
}

main().catch((error) => {
  console.error("[ai] failed to start");
  console.error(error);
  process.exitCode = 1;
});
