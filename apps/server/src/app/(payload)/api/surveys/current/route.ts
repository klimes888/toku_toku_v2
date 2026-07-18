import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import type {
  FeatureSurveyDefinition,
  FeatureSurveyQuestion,
  FeatureSurveyResponse,
  Profile,
} from '@/payload-types'

type Id = string | number

type SurveyLookup = {
  survey_id?: Id | null
  survey_key?: string | null
  survey_type?: string | null
  type?: string | null
}

type SurveyWriteBody = SurveyLookup & {
  action?: 'save' | 'status' | 'upsert'
  answers?: unknown[] | null
  locale?: 'ko' | 'ja' | 'en' | null
  presented_questions?: unknown[] | null
  response_id?: Id | null
  source?: FeatureSurveyResponse['source'] | null
  status?: FeatureSurveyResponse['status'] | null
}

type SurveyQuestionWithDoc = FeatureSurveyQuestion & {
  order?: number | null
  priority?: number | null
}

type SurveyContext = {
  answered: boolean
  profile_id: Id | null
  response: FeatureSurveyResponse | null
  survey:
    | (FeatureSurveyDefinition & {
        questions: SurveyQuestionWithDoc[]
      })
    | null
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function toId(value: unknown): Id | null {
  if (typeof value === 'string' || typeof value === 'number') return value
  if (value && typeof value === 'object') {
    const maybeId = (value as { id?: unknown }).id
    if (typeof maybeId === 'string' || typeof maybeId === 'number') {
      return maybeId
    }
  }
  return null
}

async function readJsonBody<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T
  } catch {
    return null
  }
}

async function getAuthenticatedContext(request: Request) {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: request.headers })

  if (!user) {
    return { ok: false as const, payload, error: '로그인이 필요합니다.' }
  }

  const req = await createLocalReq({ user }, payload)
  return { ok: true as const, payload, req, user }
}

async function getSurveyReadContext(request: Request) {
  const payload = await getPayload({ config })
  const auth = await payload.auth({ headers: request.headers })

  if (auth.user) {
    const req = await createLocalReq({ user: auth.user }, payload)
    return { payload, req, user: auth.user }
  }

  const req = await createLocalReq({} as never, payload)
  return { payload, req, user: null }
}

async function findProfileForUser(
  payload: Awaited<ReturnType<typeof getPayload>>,
  req: Awaited<ReturnType<typeof createLocalReq>>,
  userId: Id,
) {
  const result = await payload.find({
    collection: 'profiles',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    where: {
      user: {
        equals: userId,
      },
    },
  })

  return (result.docs[0] as Profile | undefined) ?? null
}

async function findSurveyByLookup(
  payload: Awaited<ReturnType<typeof getPayload>>,
  req: Awaited<ReturnType<typeof createLocalReq>>,
  lookup: SurveyLookup,
) {
  const surveyId = toId(lookup.survey_id)
  if (surveyId != null) {
    return (await payload.findByID({
      collection: 'feature_survey_definitions',
      depth: 0,
      id: surveyId,
      overrideAccess: true,
      req,
    })) as FeatureSurveyDefinition | null
  }

  const surveyKey = cleanText(lookup.survey_key)
  if (surveyKey) {
    const result = await payload.find({
      collection: 'feature_survey_definitions',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      req,
      where: {
        survey_key: {
          equals: surveyKey,
        },
      },
    })

    return (result.docs[0] as FeatureSurveyDefinition | undefined) ?? null
  }

  const surveyType = cleanText(lookup.survey_type ?? lookup.type) || 'onboarding_preference'
  const result = await payload.find({
    collection: 'feature_survey_definitions',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    sort: '-version',
    where: {
      and: [
        {
          type: {
            equals: surveyType,
          },
        },
        {
          current_active: {
            equals: true,
          },
        },
        {
          status: {
            equals: 'published',
          },
        },
      ],
    },
  })

  return (result.docs[0] as FeatureSurveyDefinition | undefined) ?? null
}

async function findSurveyQuestions(
  payload: Awaited<ReturnType<typeof getPayload>>,
  req: Awaited<ReturnType<typeof createLocalReq>>,
  surveyId: Id,
) {
  const result = await payload.find({
    collection: 'feature_survey_questions',
    depth: 1,
    limit: 200,
    overrideAccess: true,
    pagination: false,
    req,
    sort: 'order',
    where: {
      and: [
        {
          survey: {
            equals: surveyId,
          },
        },
        {
          is_active: {
            not_equals: false,
          },
        },
      ],
    },
  })

  return (result.docs as SurveyQuestionWithDoc[]).sort(
    (left, right) =>
      (left.order ?? 0) - (right.order ?? 0) ||
      (right.priority ?? 0) - (left.priority ?? 0),
  )
}

async function findLatestResponse(
  payload: Awaited<ReturnType<typeof getPayload>>,
  req: Awaited<ReturnType<typeof createLocalReq>>,
  profileId: Id,
  surveyId: Id,
) {
  const result = await payload.find({
    collection: 'feature_survey_responses',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    sort: '-updatedAt',
    where: {
      and: [
        {
          profile: {
            equals: profileId,
          },
        },
        {
          survey: {
            equals: surveyId,
          },
        },
      ],
    },
  })

  return (result.docs[0] as FeatureSurveyResponse | undefined) ?? null
}

async function findResponseById(
  payload: Awaited<ReturnType<typeof getPayload>>,
  req: Awaited<ReturnType<typeof createLocalReq>>,
  responseId: Id,
) {
  try {
    return (await payload.findByID({
      collection: 'feature_survey_responses',
      depth: 0,
      id: responseId,
      req,
    })) as FeatureSurveyResponse | null
  } catch {
    return null
  }
}

function normalizeResponseAnswered(response: FeatureSurveyResponse | null) {
  if (!response) return false

  if (response.status === 'completed' || response.status === 'skipped') {
    return true
  }

  const respondedQuestionCount =
    typeof response.responded_question_count === 'number'
      ? response.responded_question_count
      : 0

  return respondedQuestionCount > 0
}

async function buildSurveyContext(
  payload: Awaited<ReturnType<typeof getPayload>>,
  req: Awaited<ReturnType<typeof createLocalReq>>,
  userId: Id | null,
  lookup: SurveyLookup,
): Promise<SurveyContext> {
  const survey = await findSurveyByLookup(payload, req, lookup)
  if (!survey) {
    throw new Error('설문을 찾을 수 없습니다.')
  }

  if (userId == null) {
    return {
      answered: false,
      profile_id: null,
      response: null,
      survey: {
        ...(survey as FeatureSurveyDefinition),
        questions: await findSurveyQuestions(payload, req, survey.id),
      },
    }
  }

  const profile = await findProfileForUser(payload, req, userId)
  if (!profile) {
    return {
      answered: false,
      profile_id: null,
      response: null,
      survey: {
        ...(survey as FeatureSurveyDefinition),
        questions: await findSurveyQuestions(payload, req, survey.id),
      },
    }
  }

  const questions = await findSurveyQuestions(payload, req, survey.id)
  const response = await findLatestResponse(payload, req, profile.id, survey.id)

  return {
    answered: normalizeResponseAnswered(response),
    profile_id: profile.id,
    response,
    survey: {
      ...(survey as FeatureSurveyDefinition),
      questions,
    },
  }
}

function toResponseData(body: SurveyWriteBody, survey: FeatureSurveyDefinition) {
  const status = body.status ?? 'in_progress'

  const data: Record<string, unknown> = {
    survey: survey.id,
    status,
    source: body.source ?? 'system',
    locale: body.locale ?? 'ko',
  }

  if (Array.isArray(body.answers)) {
    data.answers = body.answers
  }

  if (Array.isArray(body.presented_questions)) {
    data.presented_questions = body.presented_questions
  }

  return data
}

export async function GET(request: Request): Promise<Response> {
  try {
    const context = await getSurveyReadContext(request)

    const url = new URL(request.url)
    const lookup: SurveyLookup = {
      survey_id: url.searchParams.get('survey_id') ?? url.searchParams.get('survey'),
      survey_key: url.searchParams.get('survey_key'),
      survey_type: url.searchParams.get('survey_type'),
      type: url.searchParams.get('type'),
    }

    const contextResult = await buildSurveyContext(
      context.payload,
      context.req,
      context.user ? (context.user.id as Id) : null,
      lookup,
    )

    return Response.json({
      ok: true,
      ...contextResult,
    })
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : '설문 상태를 불러오지 못했습니다.',
      },
      { status: 500 },
    )
  }
}

export async function POST(request: Request): Promise<Response> {
  return writeSurveyResponse(request)
}

export async function PATCH(request: Request): Promise<Response> {
  return writeSurveyResponse(request)
}

async function writeSurveyResponse(request: Request): Promise<Response> {
  try {
    const context = await getAuthenticatedContext(request)
    if (!context.ok) {
      return Response.json({ ok: false, error: context.error }, { status: 401 })
    }

    const body = (await readJsonBody<SurveyWriteBody>(request)) ?? {}
    const lookup: SurveyLookup = {
      survey_id: body.survey_id ?? null,
      survey_key: body.survey_key ?? null,
      survey_type: body.survey_type ?? body.type ?? null,
      type: body.type ?? null,
    }

    const profile = await findProfileForUser(
      context.payload,
      context.req,
      context.user.id as Id,
    )

    if (!profile) {
      return Response.json(
        { ok: false, error: '프로필을 찾을 수 없습니다.' },
        { status: 404 },
      )
    }

    const survey = await findSurveyByLookup(context.payload, context.req, lookup)
    if (!survey) {
      return Response.json(
        { ok: false, error: '활성 설문을 찾을 수 없습니다.' },
        { status: 404 },
      )
    }

    const existingResponse = toId(body.response_id)
      ? await findResponseById(
          context.payload,
          context.req,
          toId(body.response_id)!,
        )
      : await findLatestResponse(
          context.payload,
          context.req,
          profile.id,
          survey.id,
        )

    if (
      existingResponse &&
      (toId(existingResponse.profile) !== profile.id ||
        toId(existingResponse.survey) !== survey.id)
    ) {
      return Response.json(
        { ok: false, error: '응답을 수정할 권한이 없습니다.' },
        { status: 403 },
      )
    }

    const responseData = {
      ...toResponseData(body, survey),
      profile: profile.id,
    }

    if (existingResponse) {
      const updated = await context.payload.update({
        collection: 'feature_survey_responses',
        data: responseData as any,
        depth: 0,
        id: existingResponse.id,
        overrideAccess: true,
        req: context.req,
      })

      return Response.json({
        ok: true,
        answer: updated,
        answered: normalizeResponseAnswered(updated as FeatureSurveyResponse),
        response: updated,
        survey: survey,
      })
    }

    const created = await context.payload.create({
      collection: 'feature_survey_responses',
      data: responseData as any,
      depth: 0,
      overrideAccess: true,
      req: context.req,
    })

    return Response.json({
      ok: true,
      answer: created,
      answered: normalizeResponseAnswered(created as FeatureSurveyResponse),
      response: created,
      survey: survey,
    })
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : '설문 응답을 저장하지 못했습니다.',
      },
      { status: 500 },
    )
  }
}
