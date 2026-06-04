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
          "Use the full_path and parent_path context as the primary semantic clue.",
          "Interpret the final label using its category path, not as an isolated word.",
          "For food and drink taxonomy, prefer standard culinary or beverage terminology used by native speakers.",
          "Do not transliterate short labels mechanically when the taxonomy path implies a known category term.",
          "If the source term is a romanized Japanese food or drink label, restore the standard Japanese expression naturally.",
          "Avoid adding explanatory words that are not in the source label.",
          "Do not expand short labels into ingredient explanations or descriptive phrases.",
          "Return compact category names, not sentences.",
        ],
      };

    case "plain-description":
      return {
        system:
          "You translate short restaurant descriptions. Return valid JSON only. Keep the tone neutral, concise, and factual.",
        extraRules: [
          "Translate as a plain description.",
          "Do not add humor, hype, or extra detail.",
          "Prefer natural but compact phrasing.",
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
          "Do not distort ingredients, dish names, or cooking methods.",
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
          "Avoid stiff literal translation when a more natural menu expression exists in the target locale.",
          "If texture or serving style is already implied by the source, you may express it naturally in the target locale.",
          "For Korean menu labels, prefer natural menu wording, but do not replace established Japanese dish terms with descriptive paraphrases.",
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
    `Return JSON in the form {"translations":{${buildTranslationsJsonShape(input.targetLocales)}}}.`,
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
    "Translate each input item independently.",
    "Return JSON in the form {\"items\":[{\"id\":\"...\",\"translations\":{\"en\":\"...\"}}]}.",
    `Input items:\n${JSON.stringify(input.items)}`,
  ]
    .filter((value): value is string => Boolean(value))
    .join("\n");
}

function buildJapaneseFoodNameRules(input: BuildTranslationPromptInput): string[] {
  const labelOnlyRules =
    input.kind === "label"
      ? [
          "Treat short Japanese labels as menu item names or established product names, not as descriptive phrases.",
          "If the source is a short menu label, keep it short in the target locale as well.",
          "When a label contains an established Japanese culinary term, cut, condiment, preparation, or serving style, preserve it as a menu name by transliteration or standard menu borrowing rather than explaining it.",
          "Do not expand dish-name components into explanatory Korean or English if the source itself is naming the item rather than describing it.",
          "For Korean menu labels, prefer natural menu-style transliteration for established Japanese terms rather than descriptive paraphrases.",
          "For English menu labels, prefer concise menu-style borrowing or transliteration when that is how the dish would naturally appear on a menu.",
          'Avoid explanatory replacements such as turning "鬼おろし" into "coarsely grated daikon" or "굵게 간 무" when the source is using 鬼おろし as the menu term.',
        ]
      : [];

  return [
    "Preserve proper nouns, culturally specific food names, and established Japanese culinary terms when needed.",
    "Do not replace established Japanese dish or component names with generic ingredient explanations unless the source is already explanatory.",
    'Examples of terms often preserved as menu names include オニオロシ / 鬼おろし, ponzu, yuzu kosho, tataki, karaage, ankake, oyako, and negima.',
    ...labelOnlyRules,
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
