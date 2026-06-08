'use client'

import * as React from 'react'
import { Sparkles } from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

import type { StoreMenuItemModel } from './types'
import { Clickable } from './clickable'
import { MenuThumb } from './menu-thumb'
import { formatPrice, t, typeIcon, typeLabel } from './menu-utils'

export function SignatureCard({
  locale,
  item,
  onOpen,
}: {
  locale: AppLocale
  item: StoreMenuItemModel
  onOpen: (item: StoreMenuItemModel) => void
}) {
  const { t: msg } = useI18n()
  const title = t(locale, item.title)
  const desc = t(locale, item.description)
  const price = formatPrice(item)
  const isInfo = item.type === 'info'

  if (isInfo) {
    return (
      <Clickable
        onClick={() => onOpen(item)}
        ariaLabel={msg('store.detail.menu.openDetail').replace(
          '{title}',
          title,
        )}
        className="transition hover:bg-card/35 rounded-2xl"
      >
        <Card className="bg-card/55 py-2">
          <CardContent className="p-2">
            <div className="flex items-start gap-3 rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-card/55 to-card/35 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="line-clamp-2 text-base font-bold">{title}</p>
                  <Badge
                    variant="outline"
                    className="border-amber-500/30 bg-amber-500/10 text-xs text-amber-100"
                  >
                    {msg('store.detail.menu.infoLabel')}
                  </Badge>
                </div>
                {desc ? (
                  <p className="mt-2 line-clamp-4 text-sm text-muted-foreground">
                    {desc}
                  </p>
                ) : null}
                {item.categories.slice(0, 3).length ? (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {item.categories.slice(0, 3).map((c) => (
                      <Badge key={c} variant="outline" className="text-xs">
                        {c}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>
      </Clickable>
    )
  }

  return (
    <Clickable
      onClick={() => onOpen(item)}
      ariaLabel={msg('store.detail.menu.openDetail').replace('{title}', title)}
      className="transition hover:bg-card/35 rounded-2xl"
    >
      <Card className="bg-card/55 py-2">
        <CardContent className="p-2">
          <div className="flex items-start gap-3">
            <div className="relative aspect-square w-[44%] min-w-[168px] shrink-0 self-start overflow-hidden rounded-2xl border border-border bg-background/20">
              <MenuThumb thumbnail={item.thumbnail} title={title} />
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.08),rgba(0,0,0,0.35))]" />
              {item.is_signature || item.is_popular ? (
                <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
                  {item.is_signature ? (
                  <Badge className="w-fit bg-primary/18 text-xs border border-primary/30">
                    <Sparkles className="h-3.5 w-3.5" />
                    {msg('store.detail.menu.signature')}
                  </Badge>
                  ) : null}
                  {item.is_popular ? (
                  <Badge
                    variant="secondary"
                    className="w-fit border border-border/70"
                  >
                    {msg('store.detail.menu.popular')}
                  </Badge>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="line-clamp-2 text-base font-bold">{title}</p>
                  {desc ? (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                      {desc}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="shrink-0 mt-2 mb-3">
                {price ? (
                  <p className="text-lg font-semibold">{price}</p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {msg('store.detail.menu.priceInquiry')}
                  </p>
                )}
                {item.price_note ? (
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    {item.price_note}
                  </p>
                ) : null}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="text-xs">
                  <span className="mr-1 inline-flex items-center text-muted-foreground">
                    {typeIcon(item.type)}
                  </span>
                  {typeLabel(item.type)}
                </Badge>
                {item.categories.slice(0, 3).map((c) => (
                  <Badge key={c} variant="outline" className="text-xs">
                    {c}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </Clickable>
  )
}
