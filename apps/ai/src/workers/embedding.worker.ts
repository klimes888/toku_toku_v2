export const runEmbeddingWorker = async (data: any[]) => {
  return {
    worker: "embed",
    count: data.length,
    message: "Embedding worker selected. Implement embedding pipeline here.",
  };
};
