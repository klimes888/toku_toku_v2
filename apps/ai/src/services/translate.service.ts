import { translateJson } from "../clients/localai.client";

export const translateItem = async (item: any) => {
  const translated = await translateJson({
    title: item.title,
    content: item.content,
  });

  return {
    ...item,
    title: {
      ja: item.title,
      ...translated.title,
    },
    content: {
      ja: item.content,
      ...translated.content,
    },
  };
};
