import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { createLocalReq, getPayload } from 'payload'

type LocalizedText = {
  ko: string
  ja: string
  en: string
}

type FeatureMapping = {
  type: string
  value: string
  score: number
  negative_score?: number
  confidence_score?: number
  weight?: number
}

type SurveyOption = {
  key: string
  title: LocalizedText
  description?: LocalizedText
  visual_type?: string
  icon_key?: string
  emoji?: string
  accent_theme?: string
  is_active?: boolean
  order?: number
  feature_mappings: FeatureMapping[]
}

type SurveyQuestion = {
  key: string
  title: LocalizedText
  description?: LocalizedText
  question_type: string
  layout_type?: string
  mobile_columns?: number
  desktop_columns?: number
  auto_advance?: boolean
  required?: boolean
  is_random_candidate?: boolean
  priority?: number
  order?: number
  min_select_count?: number
  max_select_count?: number
  is_active?: boolean
  options: SurveyOption[]
}

type SurveyDefinition = {
  type: string
  version: number
  title: LocalizedText
  description?: LocalizedText
  estimated_minutes?: number
  show_progress?: boolean
  completion_title?: LocalizedText
  completion_description?: LocalizedText
  status: string
  current_active?: boolean
  min_answer_count?: number
  min_feature_count?: number
  min_feature_type_count?: number
  question_selection_mode?: string
  max_display_questions?: number
  allow_skip?: boolean
  allow_resume?: boolean
  reexposure_policy?: string
  reexpose_after_days?: number
}

type SurveySeedFile = {
  survey: SurveyDefinition
  questions: SurveyQuestion[]
}

function loadEnvIfMissing(repoRoot: string) {
  if (process.env.PAYLOAD_SECRET) return

  const envPath = path.join(repoRoot, '.env.development')

  try {
    const raw = fs.readFileSync(envPath, 'utf-8')
    for (const line of raw.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue

      const eq = trimmed.indexOf('=')
      if (eq === -1) continue

      const key = trimmed.slice(0, eq).trim()
      let value = trimmed.slice(eq + 1).trim()

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1)
      }

      if (key && process.env[key] == null) {
        process.env[key] = value
      }
    }
  } catch {
    // ignore missing env file
  }
}

async function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  loadEnvIfMissing(repoRoot)
  const { default: config } = await import('../payload.config')

  const dataFile = path.join(
    repoRoot,
    'src',
    'app',
    '(payload)',
    'admin',
    'seed',
    'scripts',
    'data',
    'survey.5.json',
  )

  if (!fs.existsSync(dataFile)) {
    throw new Error(`Survey data file not found: ${dataFile}`)
  }

  const raw = fs.readFileSync(dataFile, 'utf8')
  const seed = JSON.parse(raw) as SurveySeedFile
  const payload = await getPayload({ config })
  const req = await createLocalReq(
    {
      user: {
        id: 0,
        tenant_id: 'system',
        username: 'seed-survey',
      } as never,
    },
    payload,
  )

  const existingSurvey = await payload.find({
    collection: 'feature_survey_definitions',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    where: {
      and: [
        { type: { equals: seed.survey.type } },
        { version: { equals: seed.survey.version } },
      ],
    },
  })

  const existingSurveyDoc = existingSurvey.docs[0] as { id: number | string } | undefined
  let surveyId: number | string

  if (existingSurveyDoc) {
    const updated = await payload.update({
      collection: 'feature_survey_definitions',
      depth: 0,
      overrideAccess: true,
      req,
      id: existingSurveyDoc.id,
      data: seed.survey as any,
    })

    surveyId = updated.id
    console.log(
      `Updated survey: ${seed.survey.type} v${seed.survey.version} (id=${surveyId})`,
    )
  } else {
    const created = await payload.create({
      collection: 'feature_survey_definitions',
      data: seed.survey as any,
      depth: 0,
      overrideAccess: true,
      req,
    })

    surveyId = created.id
    console.log(
      `Created survey: ${seed.survey.type} v${seed.survey.version} (id=${surveyId})`,
    )
  }

  for (const question of seed.questions) {
    const existingQuestion = await payload.find({
      collection: 'feature_survey_questions',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      req,
      where: {
        and: [
          { survey: { equals: surveyId } },
          { key: { equals: question.key } },
        ],
      },
    })

    const questionData = {
      ...question,
      survey: surveyId,
    }

    const existingQuestionDoc = existingQuestion.docs[0] as
      | { id: number | string }
      | undefined

    if (existingQuestionDoc) {
      const updated = await payload.update({
        collection: 'feature_survey_questions',
        depth: 0,
        overrideAccess: true,
        req,
        id: existingQuestionDoc.id,
        data: questionData as any,
      })

      console.log(`Updated question: ${question.key} (id=${updated.id})`)
      continue
    }

    const created = await payload.create({
      collection: 'feature_survey_questions',
      data: questionData as any,
      depth: 0,
      overrideAccess: true,
      req,
    })

    console.log(`Created question: ${question.key} (id=${created.id})`)
  }

  console.log(`Survey seed completed: ${seed.questions.length} questions processed.`)
  process.exit(0)
}

main().catch((error) => {
  console.error(
    '[seed-survey] failed',
    error instanceof Error ? error.message : String(error),
  )
  process.exit(1)
})
