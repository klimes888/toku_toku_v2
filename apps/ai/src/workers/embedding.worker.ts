export const runEmbeddingWorker = async (data: any[]) => {
  console.log('[embed] worker started', {
    items: data.length,
  });

  const result = {
    worker: "embed",
    count: data.length,
    message: "Embedding worker selected. Implement embedding pipeline here.",
  };

  console.log('[embed] worker finished', result);

  return result;
};
