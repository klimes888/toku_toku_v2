export const runCategoriesWorker = async (data: any[]) => {
  return {
    worker: "categories",
    count: data.length,
    message: "Categories worker selected. Implement category pipeline here.",
  };
};
