const ENV = {
  LOCALAI_URL: process.env.LOCALAI_URL || "http://localhost:8080",
  TRANSLATE_MODEL: process.env.TRANSLATE_MODEL || "qwen2.5",
  BATCH_SIZE: Number(process.env.BATCH_SIZE || 5),
  TRANSLATE_LANGS: [
    {
      code: "ko",
      name: "Korean",
    },
    {
      code: "en",
      name: "English",
    },
    {
      code: "zh",
      name: "Chinese",
    },
  ],
};

export default ENV;
