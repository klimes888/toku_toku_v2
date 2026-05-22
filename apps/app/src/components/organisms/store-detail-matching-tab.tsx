'use client'

import * as React from 'react'
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Lock,
  Sparkles,
  Target,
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
  storeStrongFeatures: string[]
  recommendationReasons: string[]
  forWho: string[]
  loginCta: {
    title: LocalizedText
    description: LocalizedText
    buttonLabel: LocalizedText
  }
  matchSummary?: {
    matchRate: number // 0-100
    grade: 'S' | 'A' | 'B' | 'C'
    confidenceScore: number // 0-100
    preferenceCompleteness: number // 0-100
  }
  personalReasons?: string[]
  categoryScores?: MatchingCategoryScore[]
  radarData?: MatchingRadarPoint[]
  matchedFeatures?: string[]
  mismatchFeatures?: string[]
}

function t(locale: AppLocale, value: LocalizedText | undefined) {
  if (!value) return ''
  return value[locale] || value.ko || value.ja || value.en
}

function clampPct(n: number) {
  return Math.max(0, Math.min(100, n))
}

function gradeTone(grade: NonNullable<StoreDetailMatchingModel['matchSummary']>['grade']) {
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
    <div className={cn('rounded-2xl border border-border bg-background/25 p-4', className)}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-sm font-semibold text-foreground/85">{v.toFixed(0)}%</p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full border border-border bg-background/30">
        <div className="h-full bg-primary/75" style={{ width: `${v}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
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
      {label ? <p className="mb-1 font-semibold text-foreground/85">{label}</p> : null}
      {payload.map((p, idx) => (
        <p key={idx}>
          <span className="font-semibold text-foreground/80">{p.name}</span>: {Math.round(p.value)}
        </p>
      ))}
    </div>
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
    return [{ name: 'match', value: matchRate, fill: 'hsl(var(--primary))' }]
  }, [matchRate])

  const categoryData = React.useMemo(() => {
    const list = model.categoryScores ?? []
    return list.map((c) => ({ name: t(locale, c.label), score: clampPct(c.score) }))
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
    <div className="flex flex-col gap-4">
      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">추천 포인트</h3>
            <Badge variant="outline" className="ml-auto">
              매장 기준
            </Badge>
          </div>
          <p className="mt-2 text-[15px] text-muted-foreground">
            이 매장의 분위기와 강점을 빠르게 확인해보세요.
          </p>

          <Separator className="my-4 opacity-60" />

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-background/25 p-4">
              <div className="mb-2 flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold">매장 강점</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {model.storeStrongFeatures.map((f) => (
                  <Badge key={f} variant="outline" className="text-xs">
                    {f}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-background/25 p-4">
              <div className="mb-2 flex items-center gap-2">
                <BadgeCheck className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold">이런 분께 추천</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {model.forWho.map((f) => (
                  <Badge key={f} variant="secondary" className="text-xs">
                    {f}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-border bg-background/25 p-4">
            <p className="text-sm font-semibold">추천 이유</p>
            <ul className="mt-2 grid gap-2 text-[15px] text-muted-foreground">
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
        <Card className="bg-card/55">
          <CardContent className="p-5">
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-primary" />
              <h3 className="text-base font-semibold">{ctaTitle}</h3>
            </div>
            <p className="mt-2 text-[15px] text-muted-foreground">{ctaDesc}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" className="h-9 rounded-xl px-3 text-xs">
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
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="bg-card/55">
              <CardContent className="p-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <h3 className="text-base font-semibold">나와의 매칭</h3>
                  <Badge variant="outline" className="ml-auto">
                    개인화
                  </Badge>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-border bg-background/25 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">매칭률</p>
                      <Badge className="bg-primary/12 text-foreground border border-primary/25">
                        {tone.label}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{tone.hint}</p>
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
                            background={{ fill: 'rgba(255,255,255,0.06)' }}
                          />
                        </RadialBarChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="mt-2 text-center text-2xl font-semibold">
                      {matchRate.toFixed(0)}%
                    </p>
                  </div>

                  <div className="grid gap-3">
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
              <CardContent className="p-5">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-primary" />
                  <h3 className="text-base font-semibold">개인 추천 이유</h3>
                </div>
                <p className="mt-2 text-[15px] text-muted-foreground">
                  내 취향과 매장 특징이 맞닿는 지점을 요약했어요.
                </p>

                <Separator className="my-4 opacity-60" />

                <ul className="grid gap-2 text-[15px] text-muted-foreground">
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
              </CardContent>
            </Card>
          </div>

          <Card className="bg-card/55">
            <CardContent className="p-5">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                <h3 className="text-base font-semibold">카테고리별 매칭</h3>
              </div>
              <p className="mt-2 text-[15px] text-muted-foreground">
                술, 음식, 분위기, 목적, 예산 등 항목별로 얼마나 맞는지 확인해요.
              </p>

              <div className="mt-4 h-[260px] w-full rounded-2xl border border-border bg-background/25 p-3">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryData} margin={{ top: 8, right: 12, left: -8, bottom: 8 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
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
                    <Bar dataKey="score" name="점수" radius={[10, 10, 4, 4]} fill="hsl(var(--primary))" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/55">
            <CardContent className="p-5">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" />
                <h3 className="text-base font-semibold">취향 비교</h3>
              </div>
              <p className="mt-2 text-[15px] text-muted-foreground">
                내 취향(붉은 톤)과 매장 성향(연한 톤)을 비교해요.
              </p>

              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="h-[320px] rounded-2xl border border-border bg-background/25 p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData} outerRadius="78%">
                      <PolarGrid stroke="rgba(255,255,255,0.06)" />
                      <PolarAngleAxis
                        dataKey="subject"
                        tick={{ fill: 'rgba(245,238,222,0.65)', fontSize: 12 }}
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
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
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

                <div className="grid gap-3">
                  <div className="rounded-2xl border border-border bg-background/25 p-4">
                    <p className="text-sm font-semibold">잘 맞는 취향</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(model.matchedFeatures ?? []).map((f) => (
                        <Badge key={f} className="bg-primary/18 text-primary border border-primary/30 text-xs">
                          {f}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-border bg-background/25 p-4">
                    <p className="text-sm font-semibold">다를 수 있는 취향</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {(model.mismatchFeatures ?? []).map((f) => (
                        <Badge key={f} variant="outline" className="text-xs">
                          {f}
                        </Badge>
                      ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      취향은 바뀔 수 있어요. 내 프로필에서 조정하면 추천이 더 정확해져요.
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

