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
  MapPin,
  Phone,
  ShieldAlert,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import type { StoreViewTrackerContentType } from '@/hooks/use-store-view-event-tracker'
import { cn } from '@/lib/utils'
import type { StoreHeaderModel } from '@/components/organisms/store-detail-header'
import { StoreLocationMap } from '@/components/organisms/store-location-map'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

type LocalizedText = { ko: string; ja: string; en: string }

type StorePaymentGroup = {
  type: string
  descript?: string
  values: string[]
}

type StoreDetailInfoModel = StoreHeaderModel & {
  descript: LocalizedText
  address: {
    formatted: LocalizedText
    short_area: string
  }
  coordinates?: {
    lat: number | null
    lng: number | null
  } | null
  opened_date: string
  links: {
    website?: string
    instagram?: string
    google?: string
    tabelog?: string
  }
  visit: {
    payments: StorePaymentGroup[]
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
  label,
}: {
  value: string
  className?: string
  label?: string
}) {
  const { t: msg } = useI18n()
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className={cn('h-8 rounded-xl px-2.5 text-sm', className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
        } catch {
          // ignore
        }
      }}
    >
      <Copy className="mr-1.5 h-3.5 w-3.5" />
      {label ?? msg('store.detail.info.copy')}
    </Button>
  )
}

function LinkRow({
  icon,
  label,
  href,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  href?: string
  onClick?: () => void
}) {
  const { t: msg } = useI18n()
  if (!href) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/25 px-3 py-2">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">{icon}</span>
          <span className="text-sm">{label}</span>
        </div>
        <span className="text-sm text-muted-foreground">
          {msg('store.detail.info.none')}
        </span>
      </div>
    )
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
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
  onTrackContentInteraction,
}: {
  locale: AppLocale
  store: StoreDetailInfoModel
  onTrackContentInteraction?: (
    type: StoreViewTrackerContentType,
    payload?: Record<string, unknown>,
  ) => void
}) {
  const { t: msg } = useI18n()
  const intro = t(locale, store.descript)
  const recTitle = t(locale, store.recommendation.title)
  const recPoints = store.recommendation.points.map((p) => t(locale, p))
  const address = t(locale, store.address.formatted)

  return (
    <div className="flex flex-col gap-4">
      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="mb-2 flex items-center gap-2">
            <Info className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.info.introTitle')}
            </h3>
          </div>
          <p className="text-[15px] leading-relaxed text-muted-foreground">
            {intro || msg('store.detail.info.introFallback')}
          </p>
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold whitespace-pre">
              {msg('store.detail.info.recommendationTitle')}
            </h3>
          </div>

          <div className="rounded-2xl border border-dashed border-primary/45 bg-primary/8 p-4">
            <p className="text-[15px] font-semibold text-primary">{recTitle}</p>
            <ul className="mt-3 flex flex-col gap-2 text-[15px] text-muted-foreground">
              {recPoints.map((point, idx) => (
                <li
                  key={`${point}-${idx}`}
                  className="flex gap-2 rounded-xl border border-border bg-background/25 px-3 py-2.5"
                >
                  <span className="mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-sm font-semibold text-foreground/80">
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
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.info.businessTitle')}
            </h3>
            <Badge variant="outline" className="ml-auto">
              {store.business.status_label}
            </Badge>
          </div>

          <div className="flex flex-col gap-3">
            <div className="rounded-2xl border border-border bg-background/25 px-4 py-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-muted-foreground">
                    {msg('store.detail.info.todayHours')}
                  </p>
                  <p className="mt-1 text-[15px] font-semibold">
                    {store.business.today.open} - {store.business.today.close}
                  </p>
                </div>
                <p className="text-sm text-muted-foreground">
                  {msg('store.detail.info.lastOrder')}{' '}
                  <span className="font-semibold text-foreground/85">
                    {store.business.today.last_order}
                  </span>
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-background/25 px-4 py-3">
              <p className="text-sm font-semibold text-muted-foreground">
                {msg('store.detail.info.weeklyHours')}
              </p>
              <div className="mt-2 flex flex-col gap-1.5">
                {store.business.weekly.map((row, idx) => (
                  <div
                    key={`${row.day_label}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card/35 px-3 py-2 text-[13px]"
                  >
                    <div className="inline-flex flex-wrap items-center gap-2">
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
                      <span className="text-sm text-muted-foreground">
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
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.info.locationTitle')}
            </h3>
            <Badge variant="outline" className="ml-auto">
              {store.address.short_area}
            </Badge>
          </div>

          <div className="flex flex-col gap-3">
            <p className="text-[15px] text-muted-foreground">{address}</p>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={address} />
              <Button
                asChild
                type="button"
                size="sm"
                variant="outline"
                className="h-8 rounded-xl px-2.5 text-sm"
                disabled={!store.links.google}
              >
                <a
                  href={store.links.google || '#'}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    onTrackContentInteraction?.('map_open', {
                      href: store.links.google,
                      source: 'location-card',
                    })
                  }
                >
                  {msg('store.detail.info.mapButton')}
                  <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                </a>
              </Button>
            </div>

            <StoreLocationMap
              locale={locale}
              coordinates={store.coordinates}
              name={address || store.present_title}
            />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <UtensilsCrossed className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.info.basicTitle')}
            </h3>
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <p className="text-sm font-semibold text-muted-foreground">
                {msg('store.detail.info.category')}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {store.categories.map((c) => (
                  <Badge key={c} variant="outline">
                    {c}
                  </Badge>
                ))}
              </div>
            </div>

            <Separator className="opacity-50" />

            <div className="flex flex-col gap-12 sm:flex-row sm:items-start">
              <div>
                <p className="text-sm font-semibold text-muted-foreground">
                  {msg('store.detail.info.averageBudget')}
                </p>
                <p className="mt-1 text-[15px] font-semibold">
                  {store.price_per_person}
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-muted-foreground">
                  {msg('store.detail.info.openedDate')}
                </p>
                <p className="mt-1 text-[15px] font-semibold">
                  {store.opened_date}
                </p>
              </div>
            </div>

            <Separator className="opacity-50" />

            <div className="flex flex-wrap items-end gap-10">
              <div>
                <p className="text-sm font-semibold text-muted-foreground">
                  {msg('store.detail.info.phone')}
                </p>
                <p className="mt-1 text-[15px] font-semibold">
                  {store.telephone || '-'}
                </p>
              </div>
              {store.telephone ? (
                <Button
                  asChild
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-xl px-2.5 text-sm"
                >
                  <a
                    href={`tel:${store.telephone}`}
                    onClick={() =>
                      onTrackContentInteraction?.('call_tap', {
                        phone: store.telephone,
                        source: 'basic-info',
                      })
                    }
                  >
                    <Phone className="mr-1.5 h-3.5 w-3.5" />
                    {msg('store.detail.info.call')}
                  </a>
                </Button>
              ) : null}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-5 w-[50%]">
          <div className="mb-3 flex  items-center gap-2">
            <Globe className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.info.officialLinksTitle')}
            </h3>
          </div>
          <div className="flex flex-col gap-2">
            <LinkRow
              icon={<Globe className="h-4 w-4" />}
              label={msg('store.detail.info.homepage')}
              href={store.links.website}
              onClick={() =>
                onTrackContentInteraction?.('external_link_open', {
                  href: store.links.website,
                  source: 'official-links',
                  target: 'website',
                })
              }
            />
            <LinkRow
              icon={<AtSign className="h-4 w-4" />}
              label={msg('store.detail.info.instagram')}
              href={store.links.instagram}
              onClick={() =>
                onTrackContentInteraction?.('external_link_open', {
                  href: store.links.instagram,
                  source: 'official-links',
                  target: 'instagram',
                })
              }
            />
            <LinkRow
              icon={<MapPin className="h-4 w-4" />}
              label={msg('store.detail.info.googleMaps')}
              href={store.links.google}
              onClick={() =>
                onTrackContentInteraction?.('external_link_open', {
                  href: store.links.google,
                  source: 'official-links',
                  target: 'google_maps',
                })
              }
            />
            <LinkRow
              icon={<CalendarDays className="h-4 w-4" />}
              label={msg('store.detail.info.tabelog')}
              href={store.links.tabelog}
              onClick={() =>
                onTrackContentInteraction?.('external_link_open', {
                  href: store.links.tabelog,
                  source: 'official-links',
                  target: 'tabelog',
                })
              }
            />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.info.visitTitle')}
            </h3>
          </div>

          <div className="flex flex-col gap-3">
            <div>
              <p className="text-sm font-semibold text-muted-foreground">
                {msg('store.detail.info.payments')}
              </p>
              <div className="mt-2 flex flex-col gap-2">
                {store.visit.payments.map((group, i) => (
                  <div
                    key={`${group.type}-${i}`}
                    className="rounded-xl border border-border/60 bg-background/25 px-3 py-2"
                  >
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      {group.descript ? (
                        <span className="text-sm font-semibold text-muted-foreground">
                          {group.type}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {group.values.map((value) => (
                        <Badge key={value} variant="outline">
                          {value}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Separator className="opacity-50" />

            <div>
              <p className="text-sm font-semibold text-muted-foreground">
                {msg('store.detail.info.seats')}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {store.visit.seats.length > 0
                  ? store.visit.seats.map((s) => (
                      <Badge key={s} variant="outline">
                        {s}
                      </Badge>
                    ))
                  : '-'}
              </div>
            </div>

            <Separator className="opacity-50" />

            <div>
              <p className="text-sm font-semibold text-muted-foreground">
                {msg('store.detail.info.purposes')}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5 ">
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
        <CardContent className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.info.cautionsTitle')}
            </h3>
          </div>
          <div className="flex flex-col gap-2">
            {store.cautions.map((line, idx) => (
              <div
                key={`${line}-${idx}`}
                className="rounded-xl bg-background/25 px-3 py-2 text-[15px] text-muted-foreground"
              >
                {line}
              </div>
            ))}
          </div>

          <Separator className="my-4 opacity-60" />

          <div className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4" />
            <div className="grid gap-1">
              <p className="font-semibold text-foreground/80">
                {msg('store.detail.info.sourceTitle')}
              </p>
              <p className="text-muted-foreground">
                {store.sources.join(' · ')}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export type { StoreDetailInfoModel }
export type { StorePaymentGroup }
