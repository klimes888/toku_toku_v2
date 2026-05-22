'use client'

import * as React from 'react'
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  CircleHelp,
  Info,
  Lock,
  Moon,
  ShieldCheck,
  Store,
  Sparkles,
  Target,
  TriangleAlert,
  UserRound,
  UsersRound,
  Utensils,
  Wallet,
  Wine,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { AppLocale } from '@/i18n/locales'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

type LocalizedText = { ko: string; ja: string; en: string }

type FeatureKey =
  | 'drink'
  | 'food'
  | 'mood'
  | 'purpose'
  | 'budget'
  | 'companions'
  | 'store_type'
  | 'confidence'
  | 'completeness'
  | 'warning'
  | 'match'

export type FeatureInsight = {
  key: FeatureKey | string
  title: LocalizedText
  description: LocalizedText
  score?: number // 0-100
  confidenceScore?: number // 0-1
  userScore?: number // 0-100
  storeScore?: number // 0-100
  tone?: 'positive' | 'neutral' | 'warning'
}

export type MatchingCategoryScore = {
  key: string
  label: LocalizedText
  score: number // 0-100
}

export type MatchingRadarPoint = {
  key: string
  label: LocalizedText
  user: number // 0-100
  store: number // 0-100
}

export type StoreDetailMatchingModel = {
  isLoggedIn: boolean
  storeStrongFeatures: FeatureInsight[]
  recommendationReasons: string[]
  forWho: FeatureInsight[]
  loginCta: {
    title: LocalizedText
    description: LocalizedText
    buttonLabel: LocalizedText
  }
  audienceGenderRatio?: {
    male: number
    female: number
    unknown?: number
    sampleSize: number
    confidence: number // 0-1
  } | null
  matchSummary?: {
    matchRate: number // 0-100
    grade: 'S' | 'A' | 'B' | 'C'
    confidenceScore: number // 0-100
    preferenceCompleteness: number // 0-100
  }
  personalReasons?: string[]
  categoryScores?: MatchingCategoryScore[]
  radarData?: MatchingRadarPoint[]
  matchedFeatures?: FeatureInsight[]
  mismatchFeatures?: FeatureInsight[]
}

function t(locale: AppLocale, value: LocalizedText | undefined) {
  if (!value) return ''
  return value[locale] || value.ko || value.ja || value.en
}

function clampPct(n: number) {
  return Math.max(0, Math.min(100, n))
}

const CHART_PRIMARY = 'var(--primary)'

function gradeTone(
  grade: NonNullable<StoreDetailMatchingModel['matchSummary']>['grade'],
) {
  switch (grade) {
    case 'S':
      return { label: 'S', hint: '완벽에 가까워요' }
    case 'A':
      return { label: 'A', hint: '매우 잘 맞아요' }
    case 'B':
      return { label: 'B', hint: '무난하게 잘 맞아요' }
    case 'C':
      return { label: 'C', hint: '취향에 따라 갈릴 수 있어요' }
  }
}

function featureIcon(key: string) {
  switch (key) {
    case 'drink':
      return Wine
    case 'food':
      return Utensils
    case 'mood':
      return Moon
    case 'purpose':
      return UserRound
    case 'companions':
      return UsersRound
    case 'budget':
      return Wallet
    case 'store_type':
      return Store
    case 'confidence':
      return ShieldCheck
    case 'match':
      return CheckCircle2
    case 'warning':
      return TriangleAlert
    default:
      return Sparkles
  }
}

function Meter({
  label,
  value,
  className,
}: {
  label: string
  value: number
  className?: string
}) {
  const v = clampPct(value)
  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-background/25 p-5',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-base font-semibold">{label}</p>
        <p className="text-base font-semibold text-foreground/85">
          {v.toFixed(0)}%
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full border border-border bg-background/30">
        <div className="h-full bg-primary/75" style={{ width: `${v}%` }} />
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        데이터가 쌓일수록 더 정확해져요.
      </p>
    </div>
  )
}

function WarmTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: any[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-border bg-card/90 px-3 py-2 text-xs text-muted-foreground shadow-xl backdrop-blur-sm">
      {label ? (
        <p className="mb-1 font-semibold text-foreground/85">{label}</p>
      ) : null}
      {payload.map((p, idx) => (
        <p key={idx}>
          <span className="font-semibold text-foreground/80">{p.name}</span>:{' '}
          {Math.round(p.value)}
        </p>
      ))}
    </div>
  )
}

function EmptyInsightCard({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <Card className="bg-card/55">
      <CardContent className="p-6">
        <div className="flex items-center gap-2">
          <CircleHelp className="h-4 w-4 text-primary" />
          <h3 className="text-lg font-semibold">{title}</h3>
        </div>
        <p className="mt-3 text-base text-muted-foreground">{description}</p>
      </CardContent>
    </Card>
  )
}

function InsightMiniMeter({
  label,
  value,
  tone = 'positive',
}: {
  label: string
  value: number
  tone?: 'positive' | 'neutral' | 'warning'
}) {
  const v = clampPct(value)
  const barClass =
    tone === 'warning'
      ? 'bg-primary/40'
      : tone === 'neutral'
        ? 'bg-primary/55'
        : 'bg-primary/75'
  return (
    <div className="flex items-center gap-3">
      <p className="w-16 shrink-0 text-sm font-semibold text-muted-foreground">
        {label}
      </p>
      <div className="h-2 flex-1 overflow-hidden rounded-full border border-border bg-background/30">
        <div className={cn('h-full', barClass)} style={{ width: `${v}%` }} />
      </div>
      <p className="w-10 shrink-0 text-right text-sm font-semibold text-foreground/85">
        {Math.round(v)}
      </p>
    </div>
  )
}

function FeatureCard({
  locale,
  insight,
  variant = 'default',
}: {
  locale: AppLocale
  insight: FeatureInsight
  variant?: 'default' | 'match' | 'warn'
}) {
  const Icon = featureIcon(insight.key)
  const title = t(locale, insight.title)
  const desc = t(locale, insight.description)
  const score =
    typeof insight.score === 'number' ? clampPct(insight.score) : null
  const confidence =
    typeof insight.confidenceScore === 'number'
      ? Math.max(0, Math.min(1, insight.confidenceScore))
      : null
  const userScore =
    typeof insight.userScore === 'number' ? clampPct(insight.userScore) : null
  const storeScore =
    typeof insight.storeScore === 'number' ? clampPct(insight.storeScore) : null

  const tint =
    variant === 'warn'
      ? 'border-border bg-background/25'
      : variant === 'match'
        ? 'border-primary/25 bg-primary/8'
        : 'border-border bg-background/25'

  return (
    <div className={cn('rounded-2xl border p-5', tint)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2">
          <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-card/40 text-muted-foreground">
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-base font-semibold">{title}</p>
            <p className="mt-1 line-clamp-2 text-base text-muted-foreground">
              {desc}
            </p>
          </div>
        </div>

        {score != null ? (
          <div className="shrink-0 text-right">
            <p className="text-sm text-muted-foreground">점수</p>
            <p className="mt-0.5 text-xl font-semibold">{Math.round(score)}</p>
          </div>
        ) : null}
      </div>

      {userScore != null || storeScore != null ? (
        <div className="mt-3 grid gap-2">
          {userScore != null ? (
            <InsightMiniMeter label="나" value={userScore} tone="neutral" />
          ) : null}
          {storeScore != null ? (
            <InsightMiniMeter label="매장" value={storeScore} tone="positive" />
          ) : null}
        </div>
      ) : null}

      {confidence != null ? (
        <p className="mt-3 text-xs text-muted-foreground">
          신뢰도 {Math.round(confidence * 100)}%
        </p>
      ) : null}
    </div>
  )
}

function AudienceGenderCard({
  ratio,
}: {
  ratio: StoreDetailMatchingModel['audienceGenderRatio']
}) {
  const r = ratio ?? null
  const sample = r?.sampleSize ?? 0
  const ok = Boolean(r) && sample >= 10
  if (!ok) {
    return (
      <Card className="bg-card/55">
        <CardContent className="p-6">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-primary" />
            <h3 className="text-lg font-semibold">방문자 성향</h3>
          </div>
          <p className="mt-3 text-base text-muted-foreground">
            아직 방문자 데이터가 충분하지 않아요.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            표본 {sample}건 (권장 10건 이상)
          </p>
        </CardContent>
      </Card>
    )
  }

  const male = clampPct(r?.male ?? 0)
  const female = clampPct(r?.female ?? 0)
  const unknown = clampPct(r?.unknown ?? 0)
  const sum = male + female + unknown
  const m = sum ? (male / sum) * 100 : 0
  const f = sum ? (female / sum) * 100 : 0
  const u = sum ? (unknown / sum) * 100 : 0

  return (
    <Card className="bg-card/55">
      <CardContent className="p-6">
        <div className="flex items-center gap-2">
          <UsersRound className="h-4 w-4 text-primary" />
          <h3 className="text-lg font-semibold">방문자 성향</h3>
          <Badge variant="outline" className="ml-auto">
            표본 {sample}건
          </Badge>
        </div>
        <p className="mt-3 text-base text-muted-foreground">
          최근 방문자 비율(참고용)입니다.
        </p>

        <Separator className="my-4 opacity-60" />

        <div className="rounded-2xl border border-border bg-background/25 p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">남성</span>
            <span className="font-semibold text-foreground/85">
              {Math.round(m)}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full border border-border bg-background/30">
            <div className="h-full bg-primary/75" style={{ width: `${m}%` }} />
          </div>

          <div className="mt-3 mb-2 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">여성</span>
            <span className="font-semibold text-foreground/85">
              {Math.round(f)}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full border border-border bg-background/30">
            <div className="h-full bg-primary/55" style={{ width: `${f}%` }} />
          </div>

          {u > 0 ? (
            <>
              <div className="mt-3 mb-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">기타/미상</span>
                <span className="font-semibold text-foreground/85">
                  {Math.round(u)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full border border-border bg-background/30">
                <div
                  className="h-full bg-primary/35"
                  style={{ width: `${u}%` }}
                />
              </div>
            </>
          ) : null}

          <p className="mt-3 text-xs text-muted-foreground">
            신뢰도 {Math.round(clampPct((r?.confidence ?? 0) * 100))}%
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

export function StoreDetailMatchingTab({
  locale,
  model,
}: {
  locale: AppLocale
  model: StoreDetailMatchingModel
}) {
  const ctaTitle = t(locale, model.loginCta.title)
  const ctaDesc = t(locale, model.loginCta.description)
  const ctaBtn = t(locale, model.loginCta.buttonLabel)

  const matchRate = clampPct(model.matchSummary?.matchRate ?? 0)
  const grade = model.matchSummary?.grade ?? 'B'
  const tone = gradeTone(grade)

  const radialData = React.useMemo(() => {
    return [{ name: 'match', value: matchRate, fill: CHART_PRIMARY }]
  }, [matchRate])

  const categoryData = React.useMemo(() => {
    const list = model.categoryScores ?? []
    return list.map((c) => ({
      name: t(locale, c.label),
      score: clampPct(c.score),
    }))
  }, [locale, model.categoryScores])

  const radarData = React.useMemo(() => {
    const list = model.radarData ?? []
    return list.map((p) => ({
      subject: t(locale, p.label),
      user: clampPct(p.user),
      store: clampPct(p.store),
    }))
  }, [locale, model.radarData])

  return (
    <div className="flex flex-col gap-6">
      <Card className="bg-card/55">
        <CardContent className="p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-lg font-semibold">추천 포인트</h3>
            <Badge variant="outline" className="ml-auto">
              매장 기준
            </Badge>
          </div>
          <p className="mt-3 text-base text-muted-foreground">
            이 매장의 분위기와 강점을 빠르게 확인해보세요.
          </p>

          <Separator className="my-5 opacity-60" />

          <div className="flex flex-col">
            <div className="rounded-2xl border border-border bg-background/25 p-4">
              <div className="mb-2 flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" />
                <p className="text-base font-semibold">매장 강점</p>
              </div>
              {model.storeStrongFeatures.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {model.storeStrongFeatures.map((f, idx) => (
                    <FeatureCard
                      key={`${f.key}-${idx}`}
                      locale={locale}
                      insight={f}
                      variant="default"
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  아직 강점 데이터를 준비 중입니다.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-background/25 p-4 mt-3">
              <div className="mb-2 flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-primary" />
                <p className="text-base font-semibold">이런 분께 추천</p>
              </div>
              {model.forWho.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {model.forWho.map((f, idx) => (
                    <FeatureCard
                      key={`${f.key}-${idx}`}
                      locale={locale}
                      insight={f}
                      variant="match"
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  아직 추천 대상 데이터를 준비 중입니다.
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-border bg-background/25 p-5">
            <p className="text-base font-semibold">추천 이유</p>
            <ul className="mt-3 grid gap-3 text-base text-muted-foreground">
              {model.recommendationReasons.map((r, idx) => (
                <li
                  key={`${idx}-${r}`}
                  className="flex gap-2 rounded-xl bg-card/25 px-3 py-2"
                >
                  <span className="mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-background/30 text-xs font-semibold text-foreground/80">
                    {idx + 1}
                  </span>
                  <span className="min-w-0 flex-1">{r}</span>
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>

      {!model.isLoggedIn ? (
        <>
          <AudienceGenderCard ratio={model.audienceGenderRatio ?? null} />
          <Card className="bg-card/55">
            <CardContent className="p-6">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" />
                <h3 className="text-lg font-semibold">{ctaTitle}</h3>
              </div>
              <p className="mt-3 text-base text-muted-foreground">{ctaDesc}</p>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  size="sm"
                  className="h-9 rounded-xl px-3 text-xs"
                >
                  {ctaBtn}
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-9 rounded-xl bg-card/35 px-3 text-xs"
                >
                  내 취향 등록
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          <AudienceGenderCard ratio={model.audienceGenderRatio ?? null} />
          <div className="flex flex-col">
            <Card className="bg-card/55">
              <CardContent className="p-6">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <h3 className="text-lg font-semibold">나와의 매칭</h3>
                  <Badge variant="outline" className="ml-auto">
                    개인화
                  </Badge>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-border bg-background/25 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-base font-semibold">매칭률</p>
                      <Badge className="bg-primary/12 text-foreground border border-primary/25">
                        {tone.label}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {tone.hint}
                    </p>
                    <div className="mt-3 h-[140px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadialBarChart
                          innerRadius="72%"
                          outerRadius="100%"
                          data={radialData}
                          startAngle={90}
                          endAngle={-270}
                        >
                          <RadialBar
                            dataKey="value"
                            cornerRadius={999}
                            fill={CHART_PRIMARY}
                            background={{ fill: 'rgba(255,255,255,0.06)' }}
                          />
                        </RadialBarChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="mt-2 text-center text-2xl font-semibold">
                      {matchRate.toFixed(0)}%
                    </p>
                  </div>

                  <div className="grid gap-4">
                    <Meter
                      label="추천 신뢰도"
                      value={model.matchSummary?.confidenceScore ?? 0}
                    />
                    <Meter
                      label="취향 완성도"
                      value={model.matchSummary?.preferenceCompleteness ?? 0}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card/55">
              <CardContent className="p-6">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-primary" />
                  <h3 className="text-lg font-semibold">개인 추천 이유</h3>
                </div>
                <p className="mt-3 text-base text-muted-foreground">
                  내 취향과 매장 특징이 맞닿는 지점을 요약했어요.
                </p>

                <Separator className="my-5 opacity-60" />

                {(model.personalReasons ?? []).length ? (
                  <ul className="grid gap-3 text-base text-muted-foreground">
                    {(model.personalReasons ?? []).map((r, idx) => (
                      <li
                        key={`${idx}-${r}`}
                        className="flex gap-2 rounded-xl border border-border bg-background/25 px-3 py-2"
                      >
                        <span className="mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-xs font-semibold text-foreground/80">
                          {idx + 1}
                        </span>
                        <span className="min-w-0 flex-1">{r}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="rounded-2xl border border-border bg-background/25 p-4">
                    <div className="flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      <p className="text-base font-semibold">
                        아직 개인 데이터가 부족해요
                      </p>
                    </div>
                    <p className="mt-3 text-base text-muted-foreground">
                      내 취향을 더 등록하면 개인 추천 이유를 보여드릴게요.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="bg-card/55">
            <CardContent className="p-6">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                <h3 className="text-lg font-semibold">카테고리별 매칭</h3>
              </div>
              <p className="mt-3 text-base text-muted-foreground">
                술, 음식, 분위기, 목적, 예산 등 항목별로 얼마나 맞는지 확인해요.
              </p>

              {categoryData.length ? (
                <div className="mt-5 h-[260px] w-full rounded-2xl border border-border bg-background/25 p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryData}
                      margin={{ top: 8, right: 12, left: -8, bottom: 8 }}
                    >
                      <CartesianGrid
                        stroke="rgba(255,255,255,0.06)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="name"
                        tick={{ fill: 'rgba(245,238,222,0.75)', fontSize: 12 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.06)' }}
                        tickLine={false}
                        interval={0}
                        height={40}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tick={{ fill: 'rgba(245,238,222,0.55)', fontSize: 12 }}
                        axisLine={{ stroke: 'rgba(255,255,255,0.06)' }}
                        tickLine={false}
                        width={32}
                      />
                      <Tooltip content={<WarmTooltip />} />
                      <Bar
                        dataKey="score"
                        name="점수"
                        radius={[10, 10, 4, 4]}
                        fill={CHART_PRIMARY}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-border bg-background/25 p-5">
                  <div className="flex items-center gap-2">
                    <Info className="h-4 w-4 text-primary" />
                    <p className="text-base font-semibold">
                      데이터가 아직 부족해요
                    </p>
                  </div>
                  <p className="mt-3 text-base text-muted-foreground">
                    카테고리별 점수는 취향 데이터가 더 쌓이면 보여드릴게요.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-card/55">
            <CardContent className="p-6">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" />
                <h3 className="text-lg font-semibold">취향 비교</h3>
              </div>
              <p className="mt-3 text-base text-muted-foreground">
                내 취향과 매장 성향을 비교해보세요.
              </p>

              <div className="mt-5 flex flex-col">
                {radarData.length ? (
                  <div className="grid gap-3 lg:grid-cols-[1fr_220px] lg:items-start">
                    <div className="h-[365px] rounded-2xl border border-border bg-background/25 p-3">
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart data={radarData} outerRadius="78%">
                          <PolarGrid stroke="rgba(255,255,255,0.06)" />
                          <PolarAngleAxis
                            dataKey="subject"
                            tick={{
                              fill: 'rgba(245,238,222,0.65)',
                              fontSize: 12,
                            }}
                          />
                          <PolarRadiusAxis
                            angle={30}
                            domain={[0, 100]}
                            tick={false}
                            axisLine={false}
                          />
                          <Tooltip content={<WarmTooltip />} />
                          <Radar
                            name="나"
                            dataKey="user"
                            stroke={CHART_PRIMARY}
                            fill={CHART_PRIMARY}
                            fillOpacity={0.18}
                            strokeWidth={2}
                          />
                          <Radar
                            name="매장"
                            dataKey="store"
                            stroke="rgba(245,238,222,0.65)"
                            fill="rgba(245,238,222,0.22)"
                            fillOpacity={0.18}
                            strokeWidth={2}
                          />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="rounded-2xl border border-border bg-background/25 p-4">
                      <p className="text-base font-semibold">카테고리별 수치</p>
                      <div className="mt-3 grid gap-3 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <span className="h-3 w-3 rounded-full bg-primary/80" />
                          <span className="font-semibold text-foreground/85">
                            나
                          </span>
                          <span>개인 취향</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="h-3 w-3 rounded-full bg-[rgba(245,238,222,0.55)]" />
                          <span className="font-semibold text-foreground/85">
                            매장
                          </span>
                          <span>매장 성향</span>
                        </div>
                      </div>

                      <div className="grid gap-2 mt-5">
                        {radarData.map((row) => (
                          <div
                            key={row.subject}
                            className="rounded-xl border border-border bg-card/25 px-3 py-2"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <p className="truncate text-sm font-semibold text-foreground/85">
                                {row.subject}
                              </p>
                              <div className="flex items-center gap-2 text-xs">
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-2 w-2 rounded-full bg-primary/80" />
                                  <span className="font-semibold">
                                    {Math.round(row.user)}
                                  </span>
                                </span>
                                <span className="text-muted-foreground">/</span>
                                <span className="inline-flex items-center gap-1">
                                  <span className="h-2 w-2 rounded-full bg-[rgba(245,238,222,0.55)]" />
                                  <span className="font-semibold">
                                    {Math.round(row.store)}
                                  </span>
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-border bg-background/25 p-5">
                    <div className="flex items-center gap-2">
                      <Info className="h-4 w-4 text-primary" />
                      <p className="text-base font-semibold">
                        비교 데이터가 아직 없어요
                      </p>
                    </div>
                    <p className="mt-3 text-base text-muted-foreground">
                      취향이 더 등록되면 레이더 차트를 보여드릴게요.
                    </p>
                  </div>
                )}

                <div className="grid gap-4 mt-5">
                  <div className="rounded-2xl border border-border bg-background/25 p-4">
                    <p className="text-base font-semibold">잘 맞는 취향</p>
                    {model.matchedFeatures?.length ? (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {model.matchedFeatures.map((f, idx) => (
                          <FeatureCard
                            key={`${f.key}-${idx}`}
                            locale={locale}
                            insight={f}
                            variant="match"
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-3 text-base text-muted-foreground">
                        아직 잘 맞는 취향 데이터를 준비 중입니다.
                      </p>
                    )}
                  </div>
                  <div className="rounded-2xl border border-border bg-background/25 p-4">
                    <p className="text-base font-semibold">
                      확인하면 좋은 부분
                    </p>
                    {model.mismatchFeatures?.length ? (
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {model.mismatchFeatures.map((f, idx) => (
                          <FeatureCard
                            key={`${f.key}-${idx}`}
                            locale={locale}
                            insight={f}
                            variant="warn"
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-3 text-base text-muted-foreground">
                        아직 차이 포인트 데이터를 준비 중입니다.
                      </p>
                    )}
                    <p className="mt-3 text-sm text-muted-foreground">
                      취향은 바뀔 수 있어요. 내 프로필에서 조정하면 추천이 더
                      정확해져요.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
