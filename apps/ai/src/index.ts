import { runTranslateWorker } from "./workers/translate.worker";

async function main() {
  const data = [
    {
      id: 1,
      title: "こんにちは",
      content: "これはテストです",
    },
  ];

  const result = await runTranslateWorker(data);

  console.log(result);
}

main();
