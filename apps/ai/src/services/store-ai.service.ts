import type { LLMClient } from '@repo/ai'
import type { LocalizedText } from '@repo/types'

import { parseJsonObject } from '../../../../packages/ai/src/json'
import type { StoreAiInput, StoreAiOutput } from '../types/store-ai.types'

function cleanText(value: unknown) {
  if (typeof value !== 'string') return ''
  return value.trim()
}

function clamp01(value: unknown) {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0
  if (value < 0) return 0
  if (value > 1) return 1
  return value
}

function normalizeLocalizedText(value: unknown) {
  const obj =
    value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    en: cleanText(obj.en),
    ja: cleanText(obj.ja),
    ko: cleanText(obj.ko),
  } satisfies LocalizedText
}

function supportsCustomTemperature(model: string) {
  // gpt-5* models currently only accept the default temperature value.
  return !/^gpt-5/i.test(model)
}

type RawStoreAiResponse = {
  tags?: Array<{ en?: string; ja?: string; ko?: string }>
  rating?: {
    value?: number | null
    confidence_score?: number
    reason?: { en?: string; ja?: string; ko?: string }
  }
  notice?: { en?: string; ja?: string; ko?: string }
  descript?: { en?: string; ja?: string; ko?: string }
  sub_descript?: { en?: string; ja?: string; ko?: string }
  summary?: { en?: string; ja?: string; ko?: string }
}

function buildPrompt(input: StoreAiInput) {
  return [
    'You generate store fields for a Japanese dining/drinking venue record.',
    'Return JSON only with this strict shape:',
    '{"tags":[{"ja":string,"ko":string,"en":string}],"rating":{"value":number|null,"confidence_score":number,"reason":{"ja":string,"ko":string,"en":string}},"notice":{"ja":string,"ko":string,"en":string},"descript":{"ja":string,"ko":string,"en":string},"sub_descript":{"ja":string,"ko":string,"en":string},"summary":{"ja":string,"ko":string,"en":string}}',
    'Rules:',
    '- tags: up to 10 short vibe/usage tags. Output [] when not clearly supported by the input.',
    '  - Do not guess or invent. If evidence is weak, omit.',
    '  - Keep them compact label-like (e.g., "노포", "모던", "활기찬", "소개팅", "현지풍").',
    '- All text must be factual, concise, and based only on the input.',
    '- notice: up to 3 lines separated by "\\n". Each line is a user-facing caution (e.g., smoking, noisy, salty, cash-only).',
    '  - Include a notice line only when clearly supported by reviews/menus/ratings in the input.',
    '  - When subjective or weakly supported, hedge (e.g., "〜と感じる人もいます"). Avoid confident claims.',
    '- descript: 1-2 sentences. Re-interpret and rewrite store_profile.descript_ja/sub_descript_ja into a clean intro.',
    '- sub_descript: 2-4 sentences expanding on descript with concrete details (menus, price, atmosphere, etc). No hype.',
    '- summary: 1-2 sentences. Recommendation-friendly, but do not overclaim. If evidence is sparse, keep it generic.',
    '- rating.value: conservative overall score 0.0-5.0 (one decimal).',
    '  - Synthesize from available signals: ratings (with vote_count), reviews, and store_profile.total_rating.',
    '  - If evidence is insufficient (few reviews and missing/low vote_count), set value to null.',
    '  - Do not copy Tabelog/Google score directly. Use them only as weak signals.',
    '- rating.confidence_score: 0.0-1.0 based on evidence strength.',
    '- rating.reason: short (<=80 chars per language). If rating is null, explain "data insufficient" explicitly.',
    '',
    `Input JSON: ${JSON.stringify(input)}`,
  ].join('\n')
}

export class StoreAiService {
  constructor(
    private readonly client: LLMClient,
    private readonly model: string,
  ) {}

  async generate(
    input: StoreAiInput,
  ): Promise<Omit<StoreAiOutput, 'meta' | 'store_ref'>> {
    const response = await this.client.createChatCompletion({
      messages: [
        { role: 'system', content: 'You output JSON only.' },
        { role: 'user', content: buildPrompt(input) },
      ],
      model: this.model,
      ...(supportsCustomTemperature(this.model) ? { temperature: 0.2 } : {}),
    })

    const parsed = parseJsonObject<RawStoreAiResponse>(response)

    const tags = Array.isArray(parsed.tags)
      ? parsed.tags
          .map((tag) => normalizeLocalizedText(tag))
          .filter((tag) => tag.en || tag.ja || tag.ko)
          .slice(0, 10)
      : []

    const ratingValueRaw = parsed.rating?.value
    const ratingValue =
      typeof ratingValueRaw === 'number' && Number.isFinite(ratingValueRaw)
        ? Math.max(0, Math.min(5, Math.round(ratingValueRaw * 10) / 10))
        : null

    const ratingConfidence = clamp01(parsed.rating?.confidence_score)
    const ratingReason = normalizeLocalizedText(parsed.rating?.reason)

    return {
      tags,
      rating: {
        value: ratingValue,
        confidence_score: ratingConfidence,
        reason: ratingReason,
      },
      notice: normalizeLocalizedText(parsed.notice),
      descript: normalizeLocalizedText(parsed.descript),
      sub_descript: normalizeLocalizedText(parsed.sub_descript),
      summary: normalizeLocalizedText(parsed.summary),
    }
  }
}
