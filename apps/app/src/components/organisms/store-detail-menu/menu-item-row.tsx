'use client'

import * as React from 'react'
import { Sparkles } from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { Badge } from '@/components/ui/badge'

import type { StoreMenuItemModel } from './types'
import { Clickable } from './clickable'
import { MenuThumb } from './menu-thumb'
import { formatPrice, t, typeIcon, typeLabel } from './menu-utils'

export function MenuItemRow({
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
        className="transition hover:bg-card/35"
      >
        <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-card/45 to-card/30 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="line-clamp-2 text-[15px] font-semibold leading-tight">
                  {title}
                </p>
                <Badge
                  variant="outline"
                  className="border-amber-500/30 bg-amber-500/10 text-xs text-amber-100"
                >
                  {msg('store.detail.menu.infoLabel')}
                </Badge>
              </div>
              {desc ? (
                <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                  {desc}
                </p>
              ) : null}
            </div>
          </div>

          {item.categories.slice(0, 4).length ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {item.categories.slice(0, 4).map((c) => (
                <Badge key={c} variant="outline" className="text-xs">
                  {c}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      </Clickable>
    )
  }

  return (
    <Clickable
      onClick={() => onOpen(item)}
      ariaLabel={msg('store.detail.menu.openDetail').replace('{title}', title)}
      className="transition hover:bg-card/35"
    >
      <div className="flex items-start overflow-hidden rounded-2xl border border-border bg-background/25">
        <div className="relative aspect-square w-[44%] min-w-[160px] shrink-0 self-start border-r border-border bg-background/20">
          <MenuThumb thumbnail={item.thumbnail} title={title} />
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.08),rgba(0,0,0,0.35))]" />
          {item.is_signature || item.is_popular ? (
            <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
              {item.is_signature ? (
                <Badge className="w-fit bg-primary/18 text-primary border border-primary/30">
                  <Sparkles className="mr-1 h-3.5 w-3.5" />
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
          <div className="p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="line-clamp-2 text-lg font-semibold leading-tight">
                    {title}
                  </p>
                </div>
                {desc ? (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {desc}
                  </p>
                ) : null}
              </div>

              <div className="shrink-0 mb-2">
                {price ? (
                  <p className="text-sm md:text-lg font-semibold">{price}</p>
                ) : (
                  <p className="text-sm md:text-lg text-muted-foreground">
                    {msg('store.detail.menu.priceInquiry')}
                  </p>
                )}
                {item.price_note ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {item.price_note}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="text-xs">
                <span className="mr-1 inline-flex items-center text-muted-foreground">
                  {typeIcon(item.type)}
                </span>
                {typeLabel(item.type)}
              </Badge>
              {item.categories.slice(0, 4).map((c) => (
                <Badge key={c} variant="outline" className="text-xs">
                  {c}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Clickable>
  )
}
