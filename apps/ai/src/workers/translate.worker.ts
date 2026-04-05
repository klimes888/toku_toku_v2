import { translatePipeline } from "../pipelines/translate.pipeline";

export const runTranslateWorker = async (data: any[]) => {
  return translatePipeline(data);
};
