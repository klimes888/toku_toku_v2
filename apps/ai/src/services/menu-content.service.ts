import { TranslationService } from '@repo/ai'
import type { LLMClient } from '@repo/ai'

import { parseJsonObject } from '../../../../packages/ai/src/json'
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
  return [
    `Rewrite the following Japanese menu ${args.field} into factual, compact Japanese.`,
    'Return JSON only with shape: {"rewritten_ja": string}.',
    'Rules:',
    '- Keep the tone neutral, factual, and information-first.',
    '- Do not add marketing language, hype, or unsupported claims.',
    '- Preserve dish identity, ingredients, counts, and cooking methods when present.',
    '- If the source is a title, keep it short like structured menu data.',
    '- If the source is a description, normalize broken phrasing into compact natural Japanese.',
    '',
    `Menu JSON: ${JSON.stringify(args.input)}`,
    `Field: ${args.field}`,
    `Source: ${args.sourceText}`,
  ].join('\n')
}

function buildMenuGroupFieldRewritePrompt(args: {
  field: 'name' | 'description'
  input: MenuGroupRewriteInput
  sourceText: string
}) {
  return [
    `Rewrite the following Japanese menu group ${args.field} into factual, compact Japanese.`,
    'Return JSON only with shape: {"rewritten_ja": string}.',
    'Rules:',
    '- Keep the tone neutral and category-like.',
    '- Do not add hype, emotional phrasing, or unsupported details.',
    '- If the source is a group name, keep it short and structurally clean.',
    '- If decorative symbols exist, remove them unless required for meaning.',
    '',
    `Menu group JSON: ${JSON.stringify(args.input)}`,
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
