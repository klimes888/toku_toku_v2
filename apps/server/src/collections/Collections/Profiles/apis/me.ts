import type { Endpoint } from 'payload'

type ProfileUpdateBody = {
  country?: unknown
  languagePreference?: unknown
  mbti_axes?: unknown
  mbti_source?: unknown
  mbti_type?: unknown
  mbti_updated_at?: unknown
  mbti_variant?: unknown
  nickname?: unknown
  preference_cards?: unknown
  visibility?: unknown
}

const MBTI_TYPES = new Set([
  'unknown',
  'INTJ',
  'INTP',
  'ENTJ',
  'ENTP',
  'INFJ',
  'INFP',
  'ENFJ',
  'ENFP',
  'ISTJ',
  'ISFJ',
  'ESTJ',
  'ESFJ',
  'ISTP',
  'ISFP',
  'ESTP',
  'ESFP',
])

const MBTI_VARIANTS = new Set(['unknown', 'A', 'T'])
const MBTI_SOURCES = new Set(['user', 'survey', 'inferred'])
const PROFILE_COUNTRIES = new Set(['kr', 'jp', 'ch', 'etc'])
const PROFILE_LANGUAGES = new Set(['ko', 'ja', 'en'])
const PROFILE_VISIBILITIES = new Set(['public', 'private'])
const MBTI_AXIS_KEYS = [
  'introversion',
  'extraversion',
  'intuition',
  'sensing',
  'thinking',
  'feeling',
  'perceiving',
  'judging',
  'assertive',
  'turbulent',
] as const

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readEnum(value: unknown, allowed: Set<string>) {
  const text = readText(value)
  return allowed.has(text) ? text : undefined
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function readPercent(value: unknown): number | undefined {
  const number = readNumber(value)
  if (number == null) return undefined
  return Math.max(0, Math.min(100, number))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeMbtiAxes(value: unknown) {
  if (!isRecord(value)) return undefined

  const axes: Record<string, number> = {}
  for (const key of MBTI_AXIS_KEYS) {
    const percent = readPercent(value[key])
    if (percent != null) axes[key] = percent
  }

  return Object.keys(axes).length > 0 ? axes : undefined
}

function normalizePreferenceCards(value: unknown) {
  if (!Array.isArray(value)) return undefined

  return value
    .map((item) => {
      if (!isRecord(item)) return null
      const id = readText(item.id)
      const type = readText(item.type)
      const label = readText(item.label)
      const featureValue = readText(item.value)
      if (!id || !type || !label || !featureValue) return null

      return {
        id,
        type,
        label,
        value: featureValue,
        score: Math.max(0, Math.min(10, readNumber(item.score) ?? 0)),
        confidence: Math.max(
          0,
          Math.min(1, readNumber(item.confidence) ?? 0),
        ),
        active: item.active !== false,
      }
    })
    .filter(Boolean)
}

function normalizeProfileUpdate(body: ProfileUpdateBody) {
  const data: Record<string, unknown> = {}
  const nickname = readText(body.nickname)
  const country = readEnum(body.country, PROFILE_COUNTRIES)
  const languagePreference = readEnum(
    body.languagePreference,
    PROFILE_LANGUAGES,
  )
  const visibility = readEnum(body.visibility, PROFILE_VISIBILITIES)
  const mbtiType = readEnum(body.mbti_type, MBTI_TYPES)
  const mbtiVariant = readEnum(body.mbti_variant, MBTI_VARIANTS)
  const mbtiSource = readEnum(body.mbti_source, MBTI_SOURCES)
  const mbtiAxes = normalizeMbtiAxes(body.mbti_axes)
  const preferenceCards = normalizePreferenceCards(body.preference_cards)

  if (nickname) data.nickname = nickname
  if (country) data.country = country
  if (languagePreference) data.languagePreference = languagePreference
  if (visibility) data.visibility = visibility
  if (mbtiType) data.mbti_type = mbtiType
  if (mbtiVariant) data.mbti_variant = mbtiVariant
  if (mbtiSource) data.mbti_source = mbtiSource
  if (mbtiAxes) data.mbti_axes = mbtiAxes
  if (preferenceCards) data.preference_cards = preferenceCards

  if (
    mbtiType ||
    mbtiVariant ||
    mbtiSource ||
    mbtiAxes ||
    typeof body.mbti_updated_at === 'string'
  ) {
    data.mbti_updated_at =
      readText(body.mbti_updated_at) || new Date().toISOString()
  }

  return data
}

async function findProfileForCurrentUser(req: Parameters<Endpoint['handler']>[0]) {
  if (req.user?.id == null) return null

  const result = await req.payload.find({
    collection: 'profiles',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    where: {
      user: {
        equals: req.user.id,
      },
    },
  })

  return result.docs?.[0] ?? null
}

export const currentProfileEndpoint: Omit<Endpoint, 'root'> = {
  path: '/me',
  method: 'get',
  handler: async (req) => {
    const profile = await findProfileForCurrentUser(req)
    if (!profile) {
      return Response.json(
        { ok: false, error: '프로필을 찾을 수 없습니다.' },
        { status: req.user?.id == null ? 401 : 404 },
      )
    }

    return Response.json({ ok: true, profile })
  },
}

export const updateCurrentProfileEndpoint: Omit<Endpoint, 'root'> = {
  path: '/me',
  method: 'patch',
  handler: async (req) => {
    const profile = await findProfileForCurrentUser(req)
    if (!profile || !('id' in profile)) {
      return Response.json(
        { ok: false, error: '프로필을 찾을 수 없습니다.' },
        { status: req.user?.id == null ? 401 : 404 },
      )
    }

    const body = ((typeof req.json === 'function'
      ? await req.json().catch(() => null)
      : null) ?? {}) as ProfileUpdateBody
    const data = normalizeProfileUpdate(body)

    if (Object.keys(data).length === 0) {
      return Response.json(
        { ok: false, error: '수정할 데이터가 없습니다.' },
        { status: 400 },
      )
    }

    const updated = await req.payload.update({
      collection: 'profiles',
      depth: 0,
      id: (profile as { id: number | string }).id,
      overrideAccess: true,
      req,
      data,
    })

    return Response.json({ ok: true, profile: updated })
  },
}
