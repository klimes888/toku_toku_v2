import { translatePipeline } from "../pipelines/translate.pipeline";

export const runTranslateWorker = async (data: any[]) => {
  console.log('[trans] worker started', {
    items: data.length,
  });

  const result = await translatePipeline(data);

  console.log('[trans] worker finished', {
    items: data.length,
    succeeded: result.length,
  });

  return result;
};
