'use client'

import * as React from 'react'
import { AlertTriangle } from 'lucide-react'

import {
  getCurrentSurveyAction,
  saveSurveyResponseAction,
  updateSurveyResponseStatusAction,
  type SurveyDefinitionWithQuestions,
} from '@/actions/survey.actions'
import {
  clearAnonymousSurveyDraft,
  buildAnonymousSurveyDraft,
  readAnonymousSurveyDraft,
  type SurveyAnswerSnapshot,
} from '@/lib/survey-session'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useI18n } from '@/i18n/i18nProvider'

type LocalizedText = {
  en?: string | null
  ja?: string | null
  ko?: string | null
}

type SurveyOption = {
  accent_theme?: string | null
  description?: LocalizedText | null
  emoji?: string | null
  images?: unknown
  key: string
  title: LocalizedText
  visual_type?: string | null
}

type SurveyQuestion = SurveyDefinitionWithQuestions['questions'][number] & {
  options?: SurveyOption[]
}

function cleanText(value: unknown) {
  return typeof value === 'string' ? value.trim() : ''
}

function getLocalizedText(
  value: unknown,
  locale: 'ko' | 'ja' | 'en',
  fallback = '',
) {
  if (!value) return fallback
  if (typeof value === 'string') return value.trim() || fallback
  if (typeof value !== 'object') return fallback

  const record = value as LocalizedText
  return (
    cleanText(record?.[locale]) ||
    cleanText(record?.ko) ||
    cleanText(record?.ja) ||
    cleanText(record?.en) ||
    fallback
  )
}

function getImageUrl(option: { images?: unknown }): string {
  const image = option.images
  if (!image || typeof image === 'number') return ''
  if (Array.isArray(image)) {
    const first = image[0] as { url?: unknown; thumbnailURL?: unknown } | undefined
    return cleanText(first?.url) || cleanText(first?.thumbnailURL)
  }
  if (typeof image === 'object') {
    const record = image as { url?: unknown; thumbnailURL?: unknown }
    return cleanText(record.url) || cleanText(record.thumbnailURL)
  }
  return ''
}

function normalizeSurveyQuestions(
  survey: SurveyDefinitionWithQuestions | null,
): SurveyQuestion[] {
  return [...(survey?.questions ?? [])]
    .filter((question) => question.is_active !== false)
    .sort(
      (left, right) =>
        (left.order ?? 0) - (right.order ?? 0) ||
        (right.priority ?? 0) - (left.priority ?? 0),
    ) as SurveyQuestion[]
}

function buildPresentedQuestionsSnapshot(
  questions: SurveyQuestion[],
): Array<Record<string, unknown>> {
  return questions.map((question) => ({
    is_randomized: false,
    order: question.order ?? 0,
    priority: question.priority ?? 0,
    question: question.id,
    question_key: question.survey_question_key || question.key,
    question_title: question.title,
    question_type: question.question_type,
    required: question.required ?? false,
  }))
}

function buildAnswerSnapshot(question: SurveyQuestion, optionKey: string) {
  return {
    answer_payload: {
      selected_option_key: optionKey,
    },
    question: question.id,
    question_key: question.survey_question_key || question.key,
    selected_option_keys: [{ key: optionKey }],
  } satisfies SurveyAnswerSnapshot
}

function LoadingSurveyBody() {
  return (
    <div className="grid h-full gap-4">
      <Skeleton className="h-[42vh] min-h-56 rounded-[2rem]" />
      <div className="grid gap-3">
        <Skeleton className="h-8 w-2/3 rounded-full" />
        <Skeleton className="h-8 w-full rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-[1.25rem]" />
        ))}
      </div>
    </div>
  )
}

export function SurveyOnboardingModal() {
  const { locale } = useI18n()
  const [open, setOpen] = React.useState(false)
  const [skipConfirmOpen, setSkipConfirmOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [survey, setSurvey] = React.useState<SurveyDefinitionWithQuestions | null>(null)
  const [surveyProfileId, setSurveyProfileId] = React.useState<string | number | null>(
    null,
  )
  const [currentIndex, setCurrentIndex] = React.useState(0)
  const [answers, setAnswers] = React.useState<SurveyAnswerSnapshot[]>([])
  const allowCloseRef = React.useRef(false)
  const mountedRef = React.useRef(false)

  const questions = React.useMemo(
    () => normalizeSurveyQuestions(survey),
    [survey],
  )

  const currentQuestion = questions[currentIndex] ?? null
  const surveyStorageLookup = React.useMemo(
    () =>
      survey
        ? {
            surveyId: survey.id,
            surveyKey: survey.survey_key,
            surveyType: survey.type,
            type: survey.type,
          }
        : null,
    [survey],
  )

  React.useEffect(() => {
    let cancelled = false

    const run = async () => {
      setLoading(true)
      setError(null)

      const result = await getCurrentSurveyAction({
        surveyType: 'onboarding_preference',
      })

      if (cancelled) return

      if (!result.ok) {
        setSurvey(null)
        setOpen(false)
        setLoading(false)
        return
      }

      const nextSurvey = result.survey
      setSurveyProfileId(result.profile_id ?? null)

      if (!nextSurvey) {
        setSurvey(nextSurvey)
        setOpen(false)
        setLoading(false)
        return
      }

      const nextQuestions = normalizeSurveyQuestions(nextSurvey)
      const restoredDraft =
        result.profile_id == null
          ? readAnonymousSurveyDraft({
              surveyId: nextSurvey.id,
              surveyKey: nextSurvey.survey_key,
              surveyType: nextSurvey.type,
              type: nextSurvey.type,
            })
          : null

      const restoredAnswers = restoredDraft?.answers ??
        (Array.isArray(result.response?.answers)
          ? (result.response?.answers as SurveyAnswerSnapshot[])
          : [])

      const isAnswered =
        result.profile_id != null
          ? result.answered
          : restoredDraft?.status === 'completed' ||
            restoredDraft?.status === 'skipped'

      setSurvey(nextSurvey)
      setAnswers(restoredAnswers)
      if (isAnswered) {
        allowCloseRef.current = true
        setOpen(false)
      } else if (
        nextQuestions.length === 0 ||
        restoredAnswers.length >= nextQuestions.length
      ) {
        setOpen(false)
      } else {
        setCurrentIndex(restoredAnswers.length)
        setOpen(true)
      }
      setLoading(false)
    }

    run()

    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }

    if (currentIndex >= questions.length && questions.length > 0) {
      allowCloseRef.current = true
      setOpen(false)
    }
  }, [currentIndex, questions.length])

  const handleCloseAttempt = React.useCallback((nextOpen: boolean) => {
    if (nextOpen) {
      setOpen(true)
      return
    }

    if (allowCloseRef.current) {
      setOpen(false)
      allowCloseRef.current = false
      return
    }

    setSkipConfirmOpen(true)
  }, [])

  const persistAnswer = React.useCallback(
    async (question: SurveyQuestion, optionKey: string) => {
      if (!survey) return

      const nextAnswers = [
        ...answers.filter((item) => item.question !== question.id),
        buildAnswerSnapshot(question, optionKey),
      ]

      const nextStatus =
        currentIndex + 1 >= questions.length ? 'completed' : 'in_progress'

      if (surveyProfileId == null) {
        if (!surveyStorageLookup) return

        buildAnonymousSurveyDraft(surveyStorageLookup, {
          answers: nextAnswers,
          locale,
          presented_questions: buildPresentedQuestionsSnapshot(questions),
          status: nextStatus,
          survey,
        })

        setAnswers(nextAnswers)

        if (nextStatus === 'completed') {
          allowCloseRef.current = true
          setOpen(false)
          return
        }

        setCurrentIndex((prev) => Math.min(prev + 1, questions.length))
        return
      }

      setSaving(true)
      setError(null)

      const result = await saveSurveyResponseAction({
        surveyId: survey.id,
        surveyKey: survey.survey_key,
        surveyType: survey.type,
        type: survey.type,
        answers: nextAnswers,
        locale,
        presentedQuestions: buildPresentedQuestionsSnapshot(questions),
        source: 'onboarding_gate',
        status: nextStatus,
      })

      setSaving(false)

      if (!result.ok) {
        setError(result.error)
        return
      }

      if (surveyStorageLookup) {
        clearAnonymousSurveyDraft(surveyStorageLookup)
      }

      setAnswers(nextAnswers)

      if (nextStatus === 'completed') {
        allowCloseRef.current = true
        setOpen(false)
        return
      }

      setCurrentIndex((prev) => Math.min(prev + 1, questions.length))
    },
    [answers, currentIndex, locale, questions, survey, surveyProfileId, surveyStorageLookup],
  )

  const handleSkip = React.useCallback(async () => {
    if (!survey) return

    if (surveyProfileId == null) {
      if (surveyStorageLookup) {
        buildAnonymousSurveyDraft(surveyStorageLookup, {
          answers,
          locale,
          presented_questions: buildPresentedQuestionsSnapshot(questions),
          status: 'skipped',
          survey,
        })
      }

      allowCloseRef.current = true
      setSkipConfirmOpen(false)
      setOpen(false)
      return
    }

    setSaving(true)
    const result = await updateSurveyResponseStatusAction({
      surveyId: survey.id,
      surveyKey: survey.survey_key,
      surveyType: survey.type,
      type: survey.type,
      locale,
      source: 'onboarding_gate',
      status: 'skipped',
    })
    setSaving(false)

    if (!result.ok) {
      setError(result.error)
      return
    }

    if (surveyStorageLookup) {
      clearAnonymousSurveyDraft(surveyStorageLookup)
    }

    allowCloseRef.current = true
    setSkipConfirmOpen(false)
    setOpen(false)
  }, [answers, locale, questions, survey, surveyProfileId, surveyStorageLookup])

  const title = getLocalizedText(survey?.title, locale, '취향 앙케이트')
  const questionTitle = currentQuestion
    ? getLocalizedText(currentQuestion.title, locale, '질문을 불러올 수 없습니다.')
    : ''

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent
          className={cn(
            'h-[calc(100vh-1rem)] max-h-[calc(100vh-1rem)] overflow-hidden border border-border/60 bg-background p-0 text-foreground shadow-[0_30px_120px_rgba(15,23,42,0.18)] dark:border-0 dark:bg-[#111111] dark:text-white dark:shadow-[0_30px_120px_rgba(0,0,0,0.55)] sm:max-w-[min(900px,calc(100vw-1rem))]',
          )}
          showCloseButton={false}
        >
          <div className="flex h-full flex-col">
            {loading ? (
              <div className="flex h-full items-center justify-center p-4 sm:p-6">
                <div className="w-full max-w-4xl">
                  <LoadingSurveyBody />
                </div>
              </div>
            ) : !survey || !currentQuestion ? (
              <div className="flex h-full items-center justify-center p-6 text-center text-muted-foreground dark:text-white/70">
                노출할 앙케이트가 없습니다.
              </div>
            ) : (
              <>
                <DialogHeader className="px-4 pt-4 sm:px-6 sm:pt-6">
                  <DialogTitle className="sr-only">{title}</DialogTitle>
                  <DialogDescription className="sr-only">
                    {currentQuestion.description
                      ? getLocalizedText(currentQuestion.description, locale)
                      : title}
                  </DialogDescription>
                </DialogHeader>

                <div className="flex flex-1 flex-col px-4 pb-4 pt-2 sm:px-6 sm:pb-6">
                  <div className="grid h-full grid-rows-[minmax(0,1fr)_auto] gap-5">
                    <div className="flex min-h-0 flex-col gap-4">
                      <div className="relative min-h-[36vh] flex-1 overflow-hidden rounded-[2rem] border border-border/60 bg-muted/35 dark:border-0 dark:bg-black/20">
                        <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.65),transparent_60%)] dark:bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_60%)]">
                          <div className="text-center">
                            <div className="text-xs font-medium uppercase tracking-[0.3em] text-muted-foreground dark:text-white/35">
                              Q{currentIndex + 1}
                            </div>
                            <h3 className="mt-3 text-[clamp(1.6rem,3vw,2.4rem)] font-semibold tracking-tight text-foreground dark:text-white">
                              {questionTitle}
                            </h3>
                          </div>
                        </div>
                      </div>

                      {error ? (
                        <div className="rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-100">
                          {error}
                        </div>
                      ) : null}
                    </div>

                    <div
                      className={cn(
                        'grid gap-3',
                        (currentQuestion.options ?? []).length >= 5
                          ? 'grid-cols-2 sm:grid-cols-5'
                          : 'grid-cols-2 sm:grid-cols-4',
                      )}
                    >
                      {(currentQuestion.options ?? []).map((option) => {
                        const imageUrl = getImageUrl(option)
                        const optionLabel = getLocalizedText(
                          option.title,
                          locale,
                          option.key,
                        )

                        return (
                          <button
                            key={option.key}
                            type="button"
                            disabled={saving}
                            onClick={() => void persistAnswer(currentQuestion, option.key)}
                            className={cn(
                              'group relative overflow-hidden rounded-[1.5rem] border border-border/60 bg-card text-left transition duration-200 hover:-translate-y-0.5 hover:border-border/90 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:hover:border-white/25 dark:hover:bg-white/10',
                              imageUrl ? 'h-28 sm:h-32' : 'h-20 sm:h-24',
                            )}
                          >
                            {imageUrl ? (
                              <div className="absolute inset-0">
                                <img
                                  src={imageUrl}
                                  alt={optionLabel}
                                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                />
                                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.08),rgba(15,23,42,0.65))]" />
                              </div>
                            ) : null}
                            <div className="relative flex h-full items-end p-3">
                              <div
                                className={cn(
                                  'text-sm font-medium',
                                  imageUrl
                                    ? 'text-white'
                                    : 'text-foreground dark:text-white',
                                )}
                              >
                                {optionLabel}
                              </div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={skipConfirmOpen} onOpenChange={setSkipConfirmOpen}>
        <AlertDialogContent className="border-border/60 bg-background text-foreground sm:max-w-md dark:border-white/10 dark:bg-[#111318] dark:text-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-foreground dark:text-white">
              <AlertTriangle className="h-4 w-4 text-slate-500 dark:text-amber-400" />
              정말 취향 추천을 skip하시겠어요?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground dark:text-white/60">
              현재 앙케이트를 닫고 맞춤 추천을 중단합니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialogCancel
              className="border-border/60 bg-background text-foreground hover:bg-slate-50 hover:text-foreground dark:border-white/10 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 dark:hover:text-white"
              onClick={() => setSkipConfirmOpen(false)}
            >
              계속하기
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-500 text-white hover:bg-red-400"
              onClick={(event) => {
                event.preventDefault()
                void handleSkip()
              }}
            >
              skip하기
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
