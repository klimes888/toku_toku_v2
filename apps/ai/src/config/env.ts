const ENV = {
  PAYLOAD_API_TOKEN: process.env.PAYLOAD_API_TOKEN || "",
  PAYLOAD_API_URL: process.env.PAYLOAD_API_URL || "http://localhost:8000/api",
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
