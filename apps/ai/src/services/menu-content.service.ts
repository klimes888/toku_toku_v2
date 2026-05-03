import { TranslationService } from '@repo/ai'
import type { LLMClient } from '@repo/ai'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import {
  buildCompactMenuGroupRewritePayload,
  buildCompactMenuRewritePayload,
} from './preprocess.service'
import type { MenuGroupRewriteInput, MenuRewriteInput, RewrittenLocalizedField } from '../types/menu-content.types'

type RewriteResponse = {
  rewritten_ja?: string
}

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function blankField(sourceText: string): RewrittenLocalizedField {
  const source = cleanText(sourceText)
  return {
    en: '',
    ja: '',
    ko: '',
    source_ja: source,
  }
}

function buildMenuFieldRewritePrompt(args: {
  field: 'title' | 'description'
  input: MenuRewriteInput
  sourceText: string
}) {
  const compact = buildCompactMenuRewritePayload(args.input)
  const titleSpecificRules =
    args.field === 'title'
      ? [
          '- For titles, a light menu-board charm is allowed if it stays compact and natural.',
          '- Prefer appetizing, native-feeling wording over dry literal normalization.',
          '- Texture or sensory wording such as crispy, sizzling, fluffy, or tender may be used only when already implied by the source.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
        ]

  return [
    `Rewrite the following Japanese menu ${args.field} into compact, natural Japanese for a restaurant menu.`,
    'Return JSON only with shape: {"rewritten_ja": string}.',
    'Rules:',
    '- Keep the meaning faithful and menu-appropriate.',
    '- Do not add marketing language, hype, or unsupported claims.',
    '- Preserve dish identity, ingredients, counts, and cooking methods when present.',
    '- If the source is a title, keep it short like structured menu data.',
    '- If the source is a description, normalize broken phrasing into compact natural Japanese.',
    '- Compact payload schema: m=[title_ja, description_ja, group_name_ja, price_text, type(m|p)]',
    ...titleSpecificRules,
    '',
    `Input JSON: ${JSON.stringify(compact)}`,
    `Field: ${args.field}`,
    `Source: ${args.sourceText}`,
  ].join('\n')
}

function buildMenuGroupFieldRewritePrompt(args: {
  field: 'name' | 'description'
  input: MenuGroupRewriteInput
  sourceText: string
}) {
  const compact = buildCompactMenuGroupRewritePayload(args.input)
  const nameSpecificRules =
    args.field === 'name'
      ? [
          '- For group names, a light menu-board charm is allowed if it remains short and category-like.',
          '- Clean awkward wording, but keep the category recognizable at a glance.',
        ]
      : [
          '- For descriptions, keep the tone factual and compact rather than playful.',
        ]

  return [
    `Rewrite the following Japanese menu group ${args.field} into compact, natural Japanese for a restaurant menu.`,
    'Return JSON only with shape: {"rewritten_ja": string}.',
    'Rules:',
    '- Keep the meaning faithful and menu-appropriate.',
    '- Do not add hype, emotional phrasing, or unsupported details.',
    '- If the source is a group name, keep it short and structurally clean.',
    '- If decorative symbols exist, remove them unless required for meaning.',
    '- Compact payload schema: g=[name_ja, description_ja]',
    ...nameSpecificRules,
    '',
    `Input JSON: ${JSON.stringify(compact)}`,
    `Field: ${args.field}`,
    `Source: ${args.sourceText}`,
  ].join('\n')
}

export class MenuContentService {
  private readonly translator: TranslationService

  constructor(
    private readonly client: LLMClient,
    private readonly rewriteModel: string,
    private readonly translationModel: string,
  ) {
    this.translator = new TranslationService({
      client,
      model: translationModel,
    })
  }

  private async rewrite(prompt: string, sourceText: string) {
    const response = await this.client.createChatCompletion({
      messages: [
        {
          content: 'You are a precise Japanese menu editor. Output JSON only.',
          role: 'system',
        },
        {
          content: prompt,
          role: 'user',
        },
      ],
      model: this.rewriteModel,
      temperature: 0.1,
    })

    const payload = parseJsonObject<RewriteResponse>(response)
    return cleanText(payload.rewritten_ja) || cleanText(sourceText)
  }

  private async translateRewrittenText(args: {
    kind: 'label' | 'description'
    sourceText: string
  }): Promise<RewrittenLocalizedField> {
    const source = cleanText(args.sourceText)
    if (!source) {
      return blankField('')
    }

    const translations = await this.translator.translateText({
      kind: args.kind,
      promptProfile: 'factual-menu',
      sourceLocale: 'ja',
      targetLocales: ['en', 'ko'],
      text: source,
    })

    return {
      en: cleanText(translations.en),
      ja: source,
      ko: cleanText(translations.ko),
      source_ja: source,
    }
  }

  async rewriteAndTranslateMenuField(args: {
    field: 'title' | 'description'
    input: MenuRewriteInput
    sourceText: string
  }): Promise<RewrittenLocalizedField> {
    const source = cleanText(args.sourceText)
    if (!source) {
      return blankField(source)
    }

    const rewrittenJa = await this.rewrite(buildMenuFieldRewritePrompt(args), source)
    const translated = await this.translateRewrittenText({
      kind: args.field === 'title' ? 'label' : 'description',
      sourceText: rewrittenJa,
    })

    return {
      ...translated,
      source_ja: source,
    }
  }

  async rewriteAndTranslateMenuGroupField(args: {
    field: 'name' | 'description'
    input: MenuGroupRewriteInput
    sourceText: string
  }): Promise<RewrittenLocalizedField> {
    const source = cleanText(args.sourceText)
    if (!source) {
      return blankField(source)
    }

    const rewrittenJa = await this.rewrite(buildMenuGroupFieldRewritePrompt(args), source)
    const translated = await this.translateRewrittenText({
      kind: args.field === 'name' ? 'label' : 'description',
      sourceText: rewrittenJa,
    })

    return {
      ...translated,
      source_ja: source,
    }
  }
}
