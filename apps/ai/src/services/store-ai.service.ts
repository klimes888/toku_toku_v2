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

function joinPrompt(lines: Array<string | null | undefined>) {
  return lines.filter((line): line is string => Boolean(line)).join('\n')
}

type RawStoreAiResponse = {
  tags?: {
    drink?: { en?: string; ja?: string; ko?: string } | null
    purpose?: { en?: string; ja?: string; ko?: string } | null
    store_type?: { en?: string; ja?: string; ko?: string } | null
    mood?: { en?: string; ja?: string; ko?: string } | null
    gender?: { en?: string; ja?: string; ko?: string } | null
    age_group?: { en?: string; ja?: string; ko?: string } | null
    interaction?: { en?: string; ja?: string; ko?: string } | null
  } | null
  rating?: {
    value?: number | null
    confidence_score?: number
    reason?: { en?: string; ja?: string; ko?: string }
  }
  notice?: { en?: string; ja?: string; ko?: string }
  descript?: { en?: string; ja?: string; ko?: string }
  is_izakaya?: boolean | null
  is_izakaya_confidence_score?: number
  is_izakaya_reason_en?: string
  sub_descript?: { en?: string; ja?: string; ko?: string }
  summary?: { en?: string; ja?: string; ko?: string }
}

function buildPrompt(input: StoreAiInput) {
  return joinPrompt([
    'You generate store fields for a Japanese dining/drinking venue record.',
    'Return JSON only with this strict shape:',
    '{"tags":{"drink":Tag|null,"purpose":Tag|null,"store_type":Tag|null,"mood":Tag|null,"gender":Tag|null,"age_group":Tag|null,"interaction":Tag|null},"rating":{"value":number|null,"confidence_score":number,"reason":{"ja":string,"ko":string,"en":string}},"is_izakaya":boolean,"is_izakaya_confidence_score":number,"is_izakaya_reason_en":string,"notice":{"ja":string,"ko":string,"en":string},"descript":{"ja":string,"ko":string,"en":string},"sub_descript":{"ja":string,"ko":string,"en":string},"summary":{"ja":string,"ko":string,"en":string}}',
    'Where Tag is {"ja":string,"ko":string,"en":string}.',
    'Rules:',
    '- Use only the input facts. Do not guess.',
    '- tags: at most one short keyword or phrase per category, up to 7 total. If support is weak, return null for that category.',
    '- store_type must describe the venue style such as 선술집, 타치노미, 야타이, and must not be "이자카야".',
    '- gender and age_group may be set only when clearly supported.',
    '- is_izakaya: true only when the venue is clearly drinking-oriented with alcohol, snacks, and evening social use. Otherwise return false.',
    '- is_izakaya_confidence_score: 0.0 to 1.0. Lower it when evidence is mixed or weak.',
    '- is_izakaya_reason_en: <= 80 chars in plain English.',
    '- notice: up to 3 user-facing caution lines separated by "\\n". Include only clearly supported points and hedge subjective ones.',
    '- descript: 1 to 2 sentences. Lead with the scene, mood, or strongest supported reason to choose the place.',
    '- sub_descript: 2 to 4 sentences with concrete, scannable details in this order when possible: what to eat or drink -> what the place feels good for -> practical notes.',
    '- summary: 1 to 2 short sentences for card or list UI. Lead with the strongest supported reason to visit.',
    '- Keep all copy engaging and natural, not robotic, brochure-like, or overhyped.',
    '- Do not invent popularity, demographic fit, or visit purpose without evidence.',
    '- If evidence is sparse, write less and stay broad rather than promotional.',
    '- rating.value: conservative 0.0 to 5.0 score, or null when evidence is insufficient.',
    '- rating.confidence_score: 0.0 to 1.0 based on evidence strength.',
    '- rating.reason: <= 80 chars per language. If rating is null, say data is insufficient.',
    `Input JSON: ${JSON.stringify(input)}`,
  ])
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

    const tagsByCategory =
      parsed.tags && typeof parsed.tags === 'object'
        ? (parsed.tags as NonNullable<RawStoreAiResponse['tags']>)
        : null
    const tags = tagsByCategory
      ? ([
          tagsByCategory.drink,
          tagsByCategory.purpose,
          tagsByCategory.store_type,
          tagsByCategory.mood,
          tagsByCategory.gender,
          tagsByCategory.age_group,
          tagsByCategory.interaction,
        ] as const)
          .map((tag) => normalizeLocalizedText(tag))
          .map((tag) => ({
            en: cleanText(tag.en),
            ja: cleanText(tag.ja),
            ko: cleanText(tag.ko),
          }))
          .filter((tag) => tag.en || tag.ja || tag.ko)
          .filter((tag) => cleanText(tag.ko) !== '이자카야')
          .slice(0, 7)
      : []

    const ratingValueRaw = parsed.rating?.value
    const ratingValue =
      typeof ratingValueRaw === 'number' && Number.isFinite(ratingValueRaw)
        ? Math.max(0, Math.min(5, Math.round(ratingValueRaw * 10) / 10))
        : null

    const ratingConfidence = clamp01(parsed.rating?.confidence_score)
    const ratingReason = normalizeLocalizedText(parsed.rating?.reason)

    return {
      is_izakaya: parsed.is_izakaya === true,
      is_izakaya_confidence_score: clamp01(parsed.is_izakaya_confidence_score),
      is_izakaya_reason_en: cleanText(parsed.is_izakaya_reason_en),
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
