import type { LocalizedText, SupportedLocale } from "@repo/types";

import { parseJsonObject } from "../json";
import { LocalAIClient } from "../localai-client";
import { buildTranslationPromptMessages } from "./prompt-profiles";
import type {
  TranslationPromptProfile,
  TranslationTask,
  TranslationTaskKind,
  TranslationTaskResult,
} from "./types";

export interface TranslationServiceOptions {
  client: LocalAIClient;
  model: string;
}

interface TranslationResponse {
  translations: Partial<Record<SupportedLocale, string>>;
}

const translationLocales: SupportedLocale[] = ["en", "ja", "ko"];

export class TranslationService {
  private readonly client: LocalAIClient;
  private readonly model: string;

  constructor(options: TranslationServiceOptions) {
    this.client = options.client;
    this.model = options.model;
  }

  async translateText(options: {
    context?: string[];
    kind?: TranslationTaskKind;
    promptProfile?: TranslationPromptProfile;
    sourceLocale?: SupportedLocale;
    targetLocales?: SupportedLocale[];
    text: string;
  }): Promise<LocalizedText> {
    const targets = options.targetLocales ?? translationLocales;
    const prompt = buildTranslationPromptMessages({
      context: options.context,
      kind: options.kind,
      promptProfile: options.promptProfile,
      sourceLocale: options.sourceLocale,
      targetLocales: targets,
      text: options.text,
    });
    const response = await this.client.createChatCompletion({
      model: this.model,
      messages: [
        {
          role: "system",
          content: prompt.system,
        },
        {
          role: "user",
          content: prompt.user,
        },
      ],
    });

    const payload = parseJsonObject<TranslationResponse>(response);
    return payload.translations ?? {};
  }

  async translateStoreName(
    name: string,
    sourceLocale?: SupportedLocale,
  ): Promise<LocalizedText> {
    return this.translateText({
      kind: "label",
      promptProfile: "default",
      sourceLocale,
      text: name,
    });
  }

  async translateMenu(options: {
    description?: string;
    sourceLocale?: SupportedLocale;
    title: string;
  }): Promise<{
    description: LocalizedText;
    title: LocalizedText;
  }> {
    const [title, description] = await Promise.all([
      this.translateText({
        kind: "label",
        promptProfile: "classic-humorous-menu",
        text: options.title,
        sourceLocale: options.sourceLocale,
      }),
      options.description
        ? this.translateText({
            kind: "description",
            promptProfile: "classic-humorous-menu",
            text: options.description,
            sourceLocale: options.sourceLocale,
          })
        : Promise.resolve({}),
    ]);

    return { title, description };
  }

  async translateReview(
    body: string,
    sourceLocale?: SupportedLocale,
  ): Promise<LocalizedText> {
    return this.translateText({
      kind: "description",
      promptProfile: "plain-description",
      sourceLocale,
      text: body,
    });
  }

  async translateTask(task: TranslationTask): Promise<TranslationTaskResult> {
    const rawTranslations = await this.translateText({
      context: task.context,
      kind: task.kind,
      promptProfile: task.promptProfile,
      sourceLocale: task.sourceLocale,
      targetLocales: task.targetLocales,
      text: task.sourceText,
    });
    const translations = Object.fromEntries(
      task.targetLocales
        .map((locale) => [locale, rawTranslations[locale]])
        .filter((entry): entry is [string, string] => typeof entry[1] === "string"),
    );

    return {
      documentId: task.documentId,
      field: task.field,
      promptProfile: task.promptProfile,
      sourceLocale: task.sourceLocale,
      sourceText: task.sourceText,
      targetLocales: task.targetLocales,
      taskId: task.taskId,
      translations,
    };
  }
}
