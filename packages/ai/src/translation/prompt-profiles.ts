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

function buildTranslationsJsonShape(locales: SupportedLocale[]): string {
  return locales.map((locale) => `"${locale}":"..."`).join(",");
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

export function buildTranslationPromptMessages(
  input: BuildTranslationPromptInput,
): TranslationPromptMessages {
  const profile = input.promptProfile ?? "default";

  switch (profile) {
    case "taxonomy-label":
      return {
        system:
          "You translate taxonomy labels for restaurant and food data. Return valid JSON only. Keep labels short, precise, domain-correct, and structurally consistent across locales.",
        user: buildSharedUserPrompt(input, [
          "Translate as a category or taxonomy label, not as marketing copy.",
          "Use the full_path and parent_path context as the primary semantic clue.",
          "Interpret the final label using its category path, not as an isolated word.",
          "For food and drink taxonomy, prefer standard culinary or beverage terminology used by native speakers.",
          "Do not transliterate short labels mechanically when the taxonomy path implies a known category term.",
          "If the source term is a romanized Japanese food or drink label, restore the standard Japanese expression naturally.",
          "Avoid adding explanatory words that are not in the source label.",
          "Return compact category names, not sentences.",
        ]),
      };

    case "plain-description":
      return {
        system:
          "You translate short restaurant descriptions. Return valid JSON only. Keep the tone neutral, concise, and factual.",
        user: buildSharedUserPrompt(input, [
          "Translate as a plain description.",
          "Do not add humor, hype, or extra detail.",
          "Prefer natural but compact phrasing.",
        ]),
      };

    case "classic-humorous-menu":
      return {
        system:
          "You translate restaurant menu content. Return valid JSON only. The tone may feel classic and lightly humorous, but the dish identity and ingredients must stay accurate.",
        user: buildSharedUserPrompt(input, [
          "Translate for a menu shown to customers.",
          "A light classic or humorous tone is allowed if it feels natural.",
          "Do not distort ingredients, dish names, or cooking methods.",
          "Preserve proper nouns and culturally specific food names when needed.",
        ]),
      };

    case "factual-menu":
      return {
        system:
          "You translate restaurant menu content. Return valid JSON only. Keep the dish identity, ingredients, and cooking methods accurate, while making short menu labels feel natural and menu-ready to native speakers.",
        user: buildSharedUserPrompt(input, [
          "Translate for structured restaurant menu data.",
          "Keep phrasing compact and natural for a menu.",
          "Do not add unsupported details or strong marketing copy.",
          "Preserve proper nouns and culturally specific food names when needed.",
          "If the source is a short menu label, keep it short in the target locale as well.",
          "Avoid stiff literal translation when a more natural menu expression exists in the target locale.",
          "If texture or serving style is already implied by the source, you may express it naturally in the target locale.",
          'For Korean menu labels, prefer appetizing native menu wording such as "아삭아삭한", "바삭한", or "쫄깃한" when that nuance is genuinely supported by the source.',
          "For descriptions, stay clearer and more factual than for short labels.",
        ]),
      };

    case "store-summary":
      return {
        system:
          "You translate restaurant summaries for discovery surfaces. Return valid JSON only. Keep them readable, compact, and slightly vivid without sounding promotional.",
        user: buildSharedUserPrompt(input, [
          "Translate as a short store summary.",
          "Keep it natural and easy to scan.",
          "Do not invent facts beyond the source and provided context.",
        ]),
      };

    case "default":
    default:
      return {
        system:
          "You are a multilingual restaurant data translator. Return valid JSON only. Keep brand names natural and preserve food names when needed.",
        user: buildSharedUserPrompt(input, []),
      };
  }
}
