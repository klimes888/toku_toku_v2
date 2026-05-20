'use client'

import * as React from 'react'
import {
  CalendarDays,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Info,
  AtSign,
  Landmark,
  MapPin,
  Phone,
  ShieldAlert,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { cn } from '@/lib/utils'
import type { StoreHeaderModel } from '@/components/organisms/store-detail-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

type LocalizedText = { ko: string; ja: string; en: string }

type StoreDetailInfoModel = StoreHeaderModel & {
  descript: LocalizedText
  address: {
    formatted: LocalizedText
    short_area: string
  }
  opened_date: string
  links: {
    website?: string
    instagram?: string
    google?: string
    tabelog?: string
  }
  visit: {
    payments: string[]
    seats: string[]
    purposes: string[]
  }
  cautions: string[]
  sources: string[]
  business: {
    status_label: string
    today: {
      open: string
      close: string
      last_order: string
    }
    weekly: Array<{
      day_label: string
      open: string
      close: string
      last_order: string
      note?: string
    }>
  }
  recommendation: {
    title: LocalizedText
    points: LocalizedText[]
  }
}

function t(locale: AppLocale, value: LocalizedText) {
  return value[locale] || value.ko || value.ja || value.en
}

function CopyButton({
  value,
  className,
  label = '복사',
}: {
  value: string
  className?: string
  label?: string
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className={cn('h-8 rounded-xl px-2.5 text-xs', className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
        } catch {
          // ignore
        }
      }}
    >
      <Copy className="mr-1.5 h-3.5 w-3.5" />
      {label}
    </Button>
  )
}

function LinkRow({
  icon,
  label,
  href,
}: {
  icon: React.ReactNode
  label: string
  href?: string
}) {
  if (!href) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/25 px-3 py-2">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{icon}</span>
          <span className="text-sm">{label}</span>
        </div>
        <span className="text-xs text-muted-foreground">없음</span>
      </div>
    )
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/25 px-3 py-2 transition hover:bg-card/40"
    >
      <div className="flex min-w-0 items-center gap-2 text-sm">
        <span className="text-muted-foreground">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <ExternalLink className="h-4 w-4 text-muted-foreground" />
    </a>
  )
}

export function StoreDetailInfoTab({
  locale,
  store,
}: {
  locale: AppLocale
  store: StoreDetailInfoModel
}) {
  const intro = t(locale, store.descript)
  const recTitle = t(locale, store.recommendation.title)
  const recPoints = store.recommendation.points.map((p) => t(locale, p))
  const address = t(locale, store.address.formatted)

  return (
    <div className="grid gap-3 md:grid-cols-2 md:gap-4">
      <div className="grid gap-3 md:gap-4">
        <Card className="bg-card/55">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Info className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">매장 소개</h3>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {intro || '매장 소개 정보를 준비 중입니다.'}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card/55">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">추천 이유</h3>
            </div>
            <div className="rounded-2xl border border-dashed border-primary/45 bg-primary/8 p-3">
              <p className="text-sm font-semibold text-primary">{recTitle}</p>
              <ul className="mt-2 grid gap-2 text-sm text-muted-foreground">
                {recPoints.map((point, idx) => (
                  <li
                    key={`${point}-${idx}`}
                    className="flex gap-2 rounded-xl border border-border bg-background/25 px-3 py-2"
                  >
                    <span className="mt-0.5 inline-flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-[11px] font-semibold text-foreground/80">
                      {idx + 1}
                    </span>
                    <span className="min-w-0 flex-1">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/55">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">영업 정보</h3>
              <Badge variant="outline" className="ml-auto">
                {store.business.status_label}
              </Badge>
            </div>

            <div className="grid gap-2 md:grid-cols-3">
              <div className="rounded-2xl border border-border bg-background/25 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  오늘
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {store.business.today.open} - {store.business.today.close}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  라스트오더 {store.business.today.last_order}
                </p>
              </div>
              <div className="rounded-2xl border border-border bg-background/25 p-3 md:col-span-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  요일별
                </p>
                <div className="mt-2 grid gap-1.5">
                  {store.business.weekly.map((row) => (
                    <div
                      key={row.day_label}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card/40 px-3 py-2 text-xs"
                    >
                      <div className="inline-flex items-center gap-2">
                        <span className="w-10 font-semibold text-foreground/90">
                          {row.day_label}
                        </span>
                        <span className="text-muted-foreground">
                          {row.open} - {row.close}
                        </span>
                        <span className="text-muted-foreground">
                          · LO {row.last_order}
                        </span>
                      </div>
                      {row.note ? (
                        <span className="text-[11px] text-muted-foreground">
                          {row.note}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/55">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">위치 정보</h3>
              <Badge variant="outline" className="ml-auto">
                {store.address.short_area}
              </Badge>
            </div>

            <div className="grid gap-3 md:grid-cols-[1fr_240px] md:items-start">
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{address}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <CopyButton value={address} />
                  <Button
                    asChild
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-xl px-2.5 text-xs"
                    disabled={!store.links.google}
                  >
                    <a href={store.links.google || '#'} target="_blank" rel="noreferrer">
                      지도에서 보기
                      <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                    </a>
                  </Button>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-border bg-background/25">
                <div className="relative aspect-[4/3] w-full">
                  <div className="absolute inset-0 bg-[radial-gradient(900px_280px_at_35%_0%,rgba(224,77,58,0.22),transparent_60%),linear-gradient(to_bottom,rgba(255,255,255,0.06),rgba(0,0,0,0.18))]" />
                  <div className="absolute inset-0 p-3">
                    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur-sm">
                      <Landmark className="h-3.5 w-3.5 text-primary" />
                      미니 지도 (준비중)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-3 md:gap-4">
        <Card className="bg-card/55">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">기본 정보</h3>
            </div>

            <div className="grid gap-2">
              <div className="rounded-xl border border-border bg-background/25 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  카테고리
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {store.categories.map((c) => (
                    <Badge key={c} variant="outline">
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="grid gap-2 md:grid-cols-2">
                <div className="rounded-xl border border-border bg-background/25 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    평균 예산
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {store.price_per_person}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background/25 px-3 py-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    영업 개시일
                  </p>
                  <p className="mt-1 text-sm font-semibold">
                    {store.opened_date}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/25 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  전화번호
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold">
                    {store.telephone || '-'}
                  </p>
                  {store.telephone ? (
                    <Button
                      asChild
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-xl px-2.5 text-xs"
                    >
                      <a href={`tel:${store.telephone}`}>
                        <Phone className="mr-1.5 h-3.5 w-3.5" />
                        전화하기
                      </a>
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/55">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">공식 링크</h3>
            </div>
            <div className="grid gap-2">
              <LinkRow icon={<Globe className="h-4 w-4" />} label="홈페이지" href={store.links.website} />
              <LinkRow icon={<AtSign className="h-4 w-4" />} label="Instagram" href={store.links.instagram} />
              <LinkRow icon={<MapPin className="h-4 w-4" />} label="Google Maps" href={store.links.google} />
              <LinkRow icon={<CalendarDays className="h-4 w-4" />} label="Tabelog" href={store.links.tabelog} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/55">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">방문 정보</h3>
            </div>

            <div className="grid gap-2">
              <div className="rounded-xl border border-border bg-background/25 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  결제 수단
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {store.visit.payments.map((p) => (
                    <Badge key={p} variant="outline">
                      {p}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/25 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  좌석
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {store.visit.seats.map((s) => (
                    <Badge key={s} variant="outline">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background/25 px-3 py-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  이용 목적
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {store.visit.purposes.map((p) => (
                    <Badge key={p} variant="secondary">
                      {p}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/55">
          <CardContent className="p-4">
            <div className="mb-2 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold">주의사항</h3>
            </div>
            <div className="grid gap-2">
              {store.cautions.map((line, idx) => (
                <div
                  key={`${line}-${idx}`}
                  className="rounded-xl border border-border bg-background/25 px-3 py-2 text-sm text-muted-foreground"
                >
                  {line}
                </div>
              ))}
            </div>

            <Separator className="my-3 opacity-60" />

            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4" />
              <div className="grid gap-1">
                <p className="font-semibold text-foreground/80">데이터 출처</p>
                <p>{store.sources.join(' · ')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export type { StoreDetailInfoModel }
