import ENV from "../config/env";

export const translateJson = async (data: any) => {
  const prompt = `
Translate the following JSON into:

- Korean (ko)
- English (en)
- Chinese Simplified (zh)

Return JSON only.

Input:
${JSON.stringify(data, null, 2)}

Output format:
{
  "title": {
    "ko": "",
    "en": "",
    "zh": ""
  },
  "content": {
    "ko": "",
    "en": "",
    "zh": ""
  }
}
`;

  const response = await fetch(`${ENV.LOCALAI_URL}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: ENV.TRANSLATE_MODEL,
      messages: [
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0,
    }),
  });

  const dataResult = await response.json();

  const content = dataResult.choices[0].message.content;

  return JSON.parse(content);
};
