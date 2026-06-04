import type { LocalizedText, SupportedLocale } from "@repo/types";

import { parseJsonObject } from "../json";
import type { LLMClient } from "../llm-client";
import {
  buildTranslationBatchPromptMessages,
  buildTranslationPromptMessages,
} from "./prompt-profiles";
import type {
  TranslationBatchTask,
  TranslationBatchTaskResult,
  TranslationPromptProfile,
  TranslationTask,
  TranslationTaskKind,
  TranslationTaskResult,
} from "./types";

export interface TranslationServiceOptions {
  client: LLMClient;
  model: string;
}

interface TranslationResponse {
  translations: Partial<Record<SupportedLocale, string>>;
}

interface TranslationBatchResponse {
  items?: Array<{
    id?: string;
    translations?: Partial<Record<SupportedLocale, string>>;
  }>;
}

const translationLocales: SupportedLocale[] = ["en", "ja", "ko"];

export class TranslationService {
  private readonly client: LLMClient;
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

  async translateTextBatch(options: {
    items: TranslationBatchTask[];
  }): Promise<TranslationBatchTaskResult[]> {
    if (options.items.length === 0) {
      return [];
    }

    const first = options.items[0] as TranslationBatchTask;
    const targets = first.targetLocales;
    const prompt = buildTranslationBatchPromptMessages({
      context: first.context,
      items: options.items.map((item) => ({
        context: item.context,
        id: item.id,
        text: item.sourceText,
      })),
      kind: first.kind,
      promptProfile: first.promptProfile,
      sourceLocale: first.sourceLocale,
      targetLocales: targets,
      text: first.sourceText,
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

    const payload = parseJsonObject<TranslationBatchResponse>(response);
    const responseItems = Array.isArray(payload.items) ? payload.items : [];
    const translationById = new Map<
      string,
      Partial<Record<SupportedLocale, string>>
    >();

    for (const item of responseItems) {
      const id = typeof item?.id === "string" ? item.id.trim() : "";
      if (!id) continue;
      translationById.set(id, item.translations ?? {});
    }

    return options.items.map((item) => ({
      id: item.id,
      sourceLocale: item.sourceLocale,
      sourceText: item.sourceText,
      targetLocales: item.targetLocales,
      translations: translationById.get(item.id) ?? {},
    }));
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
