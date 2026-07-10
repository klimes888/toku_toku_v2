import type { SupportedLocale } from "@repo/types";

import type { TranslationPromptProfile, TranslationTaskKind } from "./types";

export interface BuildTranslationPromptInput {
  context?: string[];
  kind?: TranslationTaskKind;
  promptProfile?: TranslationPromptProfile;
  sourceLocale?: SupportedLocale;
  targetLocales: SupportedLocale[];
  text: string;
}

export interface TranslationPromptMessages {
  system: string;
  user: string;
}

export interface TranslationBatchItemInput {
  context?: string[];
  id: string;
  text: string;
}

export interface BuildTranslationBatchPromptInput
  extends BuildTranslationPromptInput {
  items: TranslationBatchItemInput[];
}

function buildTranslationsJsonShape(locales: SupportedLocale[]): string {
  return locales.map((locale) => `"${locale}":"..."`).join(",");
}

const JAPANESE_FOOD_BASE_RULES = [
  "Preserve proper nouns, culturally specific food names, and established Japanese culinary terms when needed.",
  "Do not replace established dish or component names with generic ingredient explanations unless the source is already explanatory.",
  'Examples often preserved as menu names include オニオロシ / 鬼おろし, ponzu, yuzu kosho, tataki, karaage, ankake, oyako, and negima.',
];

const JAPANESE_FOOD_LABEL_RULES = [
  "Treat short Japanese labels as menu names or established product names, not descriptions.",
  "Keep short menu labels short in the target locale as well.",
  "When a label uses an established Japanese culinary term, preserve it by transliteration or standard menu borrowing rather than explaining it.",
  'Avoid explanatory replacements such as turning "鬼おろし" into "coarsely grated daikon" or "굵게 간 무" when the source is using it as the menu term.',
];

function getPromptProfileConfig(input: BuildTranslationPromptInput): {
  extraRules: string[];
  system: string;
} {
  switch (input.promptProfile ?? "default") {
    case "taxonomy-label":
      return {
        system:
          "You translate taxonomy labels for restaurant and food data. Return valid JSON only. Keep labels short, precise, domain-correct, and structurally consistent across locales.",
        extraRules: [
          "Translate as a category or taxonomy label, not as marketing copy.",
          "Use full_path and parent_path as the main semantic clue.",
          "Prefer standard culinary or beverage terminology when the category path makes the meaning clear.",
          "Do not add explanatory words that are not already implied by the source label.",
          "Return compact category names, not sentences.",
        ],
      };

    case "phonetic-label":
      return {
        system:
          "You translate short venue and menu labels for restaurant data. Return valid JSON only. Prefer local pronunciation and conventional transliteration over semantic translation when the input is a name or established label.",
        extraRules: [
          "Translate short labels as names first, not as explanations.",
          "Prefer conventional local pronunciation or transliteration for store names, menu names, dish names, wards, districts, stations, and brand terms.",
          "Do not semantically translate proper nouns or established Japanese menu terms unless the target locale has a clearly standard equivalent.",
          "Keep the output short and label-like.",
          ...buildJapaneseFoodNameRules(input),
        ],
      };

    case "plain-description":
      return {
        system:
          "You translate short restaurant descriptions. Return valid JSON only. Keep the tone neutral, concise, and factual.",
        extraRules: [
          "Translate as a plain description.",
          "Do not add humor, hype, or extra detail.",
          "Prefer natural, compact phrasing.",
          ...buildJapaneseFoodNameRules(input),
        ],
      };

    case "classic-humorous-menu":
      return {
        system:
          "You translate restaurant menu content. Return valid JSON only. The tone may feel classic and lightly humorous, but the dish identity and ingredients must stay accurate.",
        extraRules: [
          "Translate for a menu shown to customers.",
          "A light classic or humorous tone is allowed if it feels natural.",
          "Do not distort dish identity, ingredients, or cooking methods.",
          ...buildJapaneseFoodNameRules(input),
        ],
      };

    case "factual-menu":
      return {
        system:
          "You translate restaurant menu content. Return valid JSON only. Keep the dish identity, ingredients, and cooking methods accurate, while making short menu labels feel natural and menu-ready to native speakers.",
        extraRules: [
          "Translate for structured restaurant menu data.",
          "Keep phrasing compact and natural for a menu.",
          "Do not add unsupported details or strong marketing copy.",
          "Avoid stiff literal translation when a more natural menu expression exists.",
          "For descriptions, stay clearer and more factual than for short labels.",
          ...buildJapaneseFoodNameRules(input),
        ],
      };

    case "store-summary":
      return {
        system:
          "You translate restaurant summaries for discovery surfaces. Return valid JSON only. Keep them readable, compact, and slightly vivid without sounding promotional.",
        extraRules: [
          "Translate as a short store summary.",
          "Keep it natural and easy to scan.",
          "Do not invent facts beyond the source and provided context.",
          ...buildJapaneseFoodNameRules(input),
        ],
      };

    case "default":
    default:
      return {
        system:
          "You are a multilingual restaurant data translator. Return valid JSON only. Keep brand names natural and preserve food names when needed.",
        extraRules: [...buildJapaneseFoodNameRules(input)],
      };
  }
}

function buildSharedUserPrompt(
  input: BuildTranslationPromptInput,
  extraRules: string[],
): string {
  return [
    `Translate the input into these locales: ${input.targetLocales.join(", ")}.`,
    input.sourceLocale
      ? `The source locale is ${input.sourceLocale}.`
      : "Infer the source locale.",
    input.kind ? `Content kind: ${input.kind}.` : null,
    input.context?.length ? `Context:\n- ${input.context.join("\n- ")}` : null,
    ...extraRules,
    `Return JSON as {"translations":{${buildTranslationsJsonShape(input.targetLocales)}}}.`,
    `Input:\n${input.text}`,
  ]
    .filter((value): value is string => Boolean(value))
    .join("\n");
}

function buildSharedBatchUserPrompt(
  input: BuildTranslationBatchPromptInput,
  extraRules: string[],
): string {
  return [
    `Translate each item into these locales: ${input.targetLocales.join(", ")}.`,
    input.sourceLocale
      ? `The source locale is ${input.sourceLocale}.`
      : "Infer the source locale.",
    input.kind ? `Content kind: ${input.kind}.` : null,
    input.context?.length ? `Shared context:\n- ${input.context.join("\n- ")}` : null,
    ...extraRules,
    "Translate each item independently.",
    "Return JSON as {\"items\":[{\"id\":\"...\",\"translations\":{\"en\":\"...\"}}]}.",
    `Input items:\n${JSON.stringify(input.items)}`,
  ]
    .filter((value): value is string => Boolean(value))
    .join("\n");
}

function buildJapaneseFoodNameRules(input: BuildTranslationPromptInput): string[] {
  return [
    ...JAPANESE_FOOD_BASE_RULES,
    ...(input.kind === "label" ? JAPANESE_FOOD_LABEL_RULES : []),
  ];
}

export function buildTranslationPromptMessages(
  input: BuildTranslationPromptInput,
): TranslationPromptMessages {
  const config = getPromptProfileConfig(input)

  return {
    system: config.system,
    user: buildSharedUserPrompt(input, config.extraRules),
  }
}

export function buildTranslationBatchPromptMessages(
  input: BuildTranslationBatchPromptInput,
): TranslationPromptMessages {
  const config = getPromptProfileConfig(input)

  return {
    system: config.system,
    user: buildSharedBatchUserPrompt(input, config.extraRules),
  }
}
