import type { LocalizedText, SupportedLocale } from '@repo/types'

import { parseJsonObject } from '../json'
import { LocalAIClient } from '../localai-client'

export interface TranslationServiceOptions {
  client: LocalAIClient
  model: string
}

interface TranslationResponse {
  translations: Partial<Record<SupportedLocale, string>>
}

const translationLocales: SupportedLocale[] = ['en', 'ja', 'ko']

export class TranslationService {
  private readonly client: LocalAIClient
  private readonly model: string

  constructor(options: TranslationServiceOptions) {
    this.client = options.client
    this.model = options.model
  }

  async translateText(options: {
    sourceLocale?: SupportedLocale
    targetLocales?: SupportedLocale[]
    text: string
  }): Promise<LocalizedText> {
    const targets = options.targetLocales ?? translationLocales
    const response = await this.client.createChatCompletion({
      model: this.model,
      messages: [
        {
          role: 'system',
          content:
            'You are a multilingual restaurant data translator. Return valid JSON only. Keep brand names natural and preserve food names when needed.',
        },
        {
          role: 'user',
          content: [
            `Translate the input into these locales: ${targets.join(', ')}.`,
            options.sourceLocale ? `The source locale is ${options.sourceLocale}.` : 'Infer the source locale.',
            'Return JSON in the form {"translations":{"en":"...","ja":"...","ko":"..."}}.',
            `Input:\n${options.text}`,
          ].join('\n'),
        },
      ],
    })

    const payload = parseJsonObject<TranslationResponse>(response)
    return payload.translations ?? {}
  }

  async translateStoreName(name: string, sourceLocale?: SupportedLocale): Promise<LocalizedText> {
    return this.translateText({ text: name, sourceLocale })
  }

  async translateMenu(options: {
    description?: string
    sourceLocale?: SupportedLocale
    title: string
  }): Promise<{
    description: LocalizedText
    title: LocalizedText
  }> {
    const [title, description] = await Promise.all([
      this.translateText({
        text: options.title,
        sourceLocale: options.sourceLocale,
      }),
      options.description
        ? this.translateText({
            text: options.description,
            sourceLocale: options.sourceLocale,
          })
        : Promise.resolve({}),
    ])

    return { title, description }
  }

  async translateReview(body: string, sourceLocale?: SupportedLocale): Promise<LocalizedText> {
    return this.translateText({ text: body, sourceLocale })
  }
}
