'use client'

import * as React from 'react'
import { ChevronLeft, ChevronRight, Image as ImageIcon, Sparkles } from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'

import type { StoreMenuItemModel } from './types'
import { formatPrice, getMenuImages, t, typeIcon, typeLabel } from './menu-utils'

export function MenuDetailDialog({
  locale,
  menu,
  open,
  onOpenChange,
}: {
  locale: AppLocale
  menu: StoreMenuItemModel | null
  open: boolean
  onOpenChange: (next: boolean) => void
}) {
  const { t: msg } = useI18n()
  const images = React.useMemo(() => (menu ? getMenuImages(menu) : []), [menu])
  const [idx, setIdx] = React.useState(0)

  React.useEffect(() => {
    setIdx(0)
  }, [menu?.id])

  const count = images.length
  const hasNav = count >= 2
  const title = menu ? t(locale, menu.title) : ''
  const desc = menu ? t(locale, menu.description) : ''
  const price = menu ? formatPrice(menu) : null
  const isInfo = menu?.type === 'info'

  const goPrev = React.useCallback(() => {
    if (!hasNav) return
    setIdx((p) => (p - 1 + count) % count)
  }, [count, hasNav])

  const goNext = React.useCallback(() => {
    if (!hasNav) return
    setIdx((p) => (p + 1) % count)
  }, [count, hasNav])

  React.useEffect(() => {
    if (!open || !hasNav) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goPrev()
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        goNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNext, goPrev, hasNav, open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto p-0">
        <div className="overflow-hidden rounded-2xl">
          {!isInfo ? (
            <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-background/20">
              {count > 0 ? (
                <img
                  src={images[idx]?.src}
                  alt={images[idx]?.alt || title || ''}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center text-muted-foreground">
                  <ImageIcon className="h-10 w-10" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.06),rgba(0,0,0,0.55))]" />

              {menu?.is_signature || menu?.is_popular ? (
                <div className="pointer-events-none absolute left-4 top-4 flex flex-col gap-1">
                  {menu?.is_signature ? (
                      <Badge className="w-fit bg-primary/18 text-primary border border-primary/30">
                      <Sparkles className="mr-1 h-3.5 w-3.5" />
                      {msg('store.detail.menu.signature')}
                    </Badge>
                  ) : null}
                  {menu?.is_popular ? (
                    <Badge variant="secondary" className="w-fit border border-border/70">
                      {msg('store.detail.menu.popular')}
                    </Badge>
                  ) : null}
                </div>
              ) : null}

              {hasNav ? (
                <>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="absolute left-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-card/70 backdrop-blur-sm"
                    onClick={goPrev}
                    aria-label={msg('store.detail.menu.previousImage')}
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="outline"
                    className="absolute right-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-card/70 backdrop-blur-sm"
                    onClick={goNext}
                    aria-label={msg('store.detail.menu.nextImage')}
                  >
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                  <div className="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-2">
                    <div className="rounded-full border border-border bg-card/70 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur-sm">
                      {idx + 1} / {count}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {images.map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          className={cn(
                            'h-2.5 w-2.5 rounded-full border border-border/70 bg-background/40',
                            i === idx && 'bg-primary/70 border-primary/50',
                          )}
                          onClick={() => setIdx(i)}
                          aria-label={`${i + 1}${msg('store.detail.menu.imageOrdinal')}`}
                        />
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          ) : (
            <div className="border-b border-border bg-gradient-to-br from-amber-500/10 via-card/70 to-card/55 px-6 py-8">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <DialogTitle className="text-xl leading-tight">
                      {title}
                    </DialogTitle>
                    <Badge
                      variant="outline"
                      className="border-amber-500/30 bg-amber-500/10 text-xs text-amber-100"
                    >
                      {msg('store.detail.menu.infoLabel')}
                    </Badge>
                  </div>
                  {desc ? (
                    <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                      {desc}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          )}

          <div className="p-6">
            <DialogHeader className="gap-2">
              {!isInfo ? (
                <>
                  <DialogTitle className="text-xl leading-tight">{title}</DialogTitle>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      <span className="mr-1 inline-flex items-center text-muted-foreground">
                        {menu ? typeIcon(menu.type) : null}
                      </span>
                      {menu ? typeLabel(menu.type) : ''}
                    </Badge>
                    {price ? (
                      <Badge className="bg-primary/12 text-foreground border border-primary/25">
                        {price}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs">
                        {msg('store.detail.menu.priceInquiry')}
                      </Badge>
                    )}
                  </div>
                </>
              ) : null}
              {!isInfo && menu?.price_note ? (
                <p className="text-sm text-muted-foreground">{menu.price_note}</p>
              ) : null}
            </DialogHeader>

            {!isInfo ? (
              desc ? (
                <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                  {desc}
                </p>
              ) : (
                  <p className="mt-4 text-[15px] text-muted-foreground">
                  {msg('store.detail.menu.descriptionFallback')}
                </p>
              )
            ) : null}

            {menu?.categories?.length ? (
              <>
                <Separator className="my-5 opacity-60" />
                <div className="flex flex-wrap gap-2">
                  {menu.categories.map((c) => (
                    <Badge key={c} variant="outline" className="text-xs">
                      {c}
                    </Badge>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
