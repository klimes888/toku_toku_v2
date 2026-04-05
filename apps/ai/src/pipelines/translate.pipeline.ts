import { translateItem } from "../services/translate.service";

export const translatePipeline = async (items: any[]) => {
  const results = await Promise.all(items.map((item) => translateItem(item)));

  return results;
};
