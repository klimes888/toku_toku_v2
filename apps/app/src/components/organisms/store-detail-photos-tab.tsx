'use client'

import * as React from 'react'
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Layers,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { getStoreReviewsById } from '@/actions/review.actions'
import { getStoreMenuDataById } from '@/actions/store.actions'
import type { StoreViewTrackerContentType } from '@/hooks/use-store-view-event-tracker'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import type { StoreDetailMenuData } from '@/lib/store-detail-menu-mapper'

type LocalizedText = { ko: string; ja: string; en: string }

export type PhotoCategory = 'store' | 'review' | 'menu' | 'seat'
export type PhotoFilter = 'all' | PhotoCategory

export type PhotoItem = {
  id: string
  src: string
  alt?: string
  category: PhotoCategory
  caption?: LocalizedText
  source?: string | null
  sourceType?: string | null
  createdAt?: string | null
  order?: number | null
}

function t(locale: AppLocale, value: LocalizedText | undefined) {
  if (!value) return ''
  return value[locale] || value.ko || value.ja || value.en
}

function categoryLabel(
  c: PhotoFilter,
  msg: (key: string) => string,
) {
  switch (c) {
    case 'all':
      return msg('store.detail.photos.all')
    case 'store':
      return msg('store.detail.photos.store')
    case 'review':
      return msg('store.detail.photos.review')
    case 'menu':
      return msg('store.detail.photos.menu')
    case 'seat':
      return msg('store.detail.photos.seat')
  }
}

function categoryBadgeVariant(c: PhotoCategory) {
  switch (c) {
    case 'store':
      return 'outline' as const
    case 'review':
      return 'secondary' as const
    case 'menu':
      return 'outline' as const
    case 'seat':
      return 'outline' as const
  }
}

function ClickableTile({
  children,
  onClick,
  ariaLabel,
  className,
}: {
  children: React.ReactNode
  onClick: () => void
  ariaLabel: string
  className?: string
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onClick()
        }
      }}
      className={cn(
        'group cursor-pointer outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
    >
      {children}
    </div>
  )
}

function Lightbox({
  locale,
  msg,
  items,
  index,
  open,
  onOpenChange,
  onIndexChange,
}: {
  locale: AppLocale
  msg: (key: string) => string
  items: PhotoItem[]
  index: number
  open: boolean
  onOpenChange: (next: boolean) => void
  onIndexChange: (next: number) => void
}) {
  const count = items.length
  const safeIndex = count ? ((index % count) + count) % count : 0
  const item = items[safeIndex]

  const goPrev = React.useCallback(() => {
    if (!count) return
    onIndexChange((safeIndex - 1 + count) % count)
  }, [count, onIndexChange, safeIndex])

  const goNext = React.useCallback(() => {
    if (!count) return
    onIndexChange((safeIndex + 1) % count)
  }, [count, onIndexChange, safeIndex])

  React.useEffect(() => {
    if (!open || count < 2) return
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
  }, [count, goNext, goPrev, open])

  const caption = item?.caption ? t(locale, item.caption) : ''

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto p-0">
        <div className="overflow-hidden rounded-2xl">
          <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-background/20">
            {item?.src ? (
              <img
                src={item.src}
                alt={item.alt || caption || ''}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 grid place-items-center text-muted-foreground">
                <ImageIcon className="h-10 w-10" />
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.05),rgba(0,0,0,0.65))]" />

            {count >= 2 ? (
              <>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="absolute left-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-card/70 backdrop-blur-sm"
                  onClick={goPrev}
                    aria-label={msg('store.detail.photos.prevPhoto')}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="absolute right-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-card/70 backdrop-blur-sm"
                  onClick={goNext}
                    aria-label={msg('store.detail.photos.nextPhoto')}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </>
            ) : null}

            <div className="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-2">
              <div className="rounded-full border border-border bg-card/70 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur-sm">
                {count ? safeIndex + 1 : 0} / {count}
              </div>
              {count >= 2 ? (
                <div className="flex items-center gap-1.5">
                  {items.slice(0, 10).map((_, i) => (
                    <button
                      key={items[i]?.id ?? i}
                      type="button"
                      className={cn(
                        'h-2.5 w-2.5 rounded-full border border-border/70 bg-background/40',
                        i === safeIndex && 'bg-primary/70 border-primary/50',
                      )}
                      onClick={() => onIndexChange(i)}
                          aria-label={`${i + 1}${msg('store.detail.menu.imageOrdinal')}`}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="p-6">
            <DialogHeader className="gap-2">
              <DialogTitle className="text-xl leading-tight">
                {msg('store.detail.photos.title')}
              </DialogTitle>
              <div className="flex flex-wrap items-center gap-2">
                {item?.category ? (
                  <Badge variant={categoryBadgeVariant(item.category)}>
                    {categoryLabel(item.category, msg)}
                  </Badge>
                ) : null}
                {item?.sourceType ? (
                  <Badge variant="outline" className="text-xs">
                    {item.sourceType}
                  </Badge>
                ) : null}
              </div>
              {caption ? (
                <p className="text-sm text-muted-foreground">{caption}</p>
              ) : null}
            </DialogHeader>

            {(item?.source || item?.createdAt) ? (
              <>
                <Separator className="my-5 opacity-60" />
                <div className="grid gap-2 text-sm text-muted-foreground">
                  {item?.source ? (
                    <div className="flex items-center justify-between gap-3">
                      <span>{msg('store.detail.photos.source')}</span>
                      <span className="truncate text-foreground/85">
                        {item.source}
                      </span>
                    </div>
                  ) : null}
                  {item?.createdAt ? (
                    <div className="flex items-center justify-between gap-3">
                      <span>{msg('store.detail.photos.date')}</span>
                      <span className="text-foreground/85">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function StoreDetailPhotosTab({
  locale,
  storeId,
  photos,
  pageSize = 12,
  onTrackContentInteraction,
}: {
  locale: AppLocale
  storeId: string
  photos: PhotoItem[]
  pageSize?: number
  onTrackContentInteraction?: (
    type: StoreViewTrackerContentType,
    payload?: Record<string, unknown>,
  ) => void
}) {
  const { t: msg } = useI18n()
  const [filter, setFilter] = React.useState<PhotoFilter>('all')
  const [page, setPage] = React.useState(1)
  const [lightboxOpen, setLightboxOpen] = React.useState(false)
  const [lightboxIndex, setLightboxIndex] = React.useState(0)
  const [menuData, setMenuData] = React.useState<StoreDetailMenuData | null>(
    null,
  )
  const [reviewPhotos, setReviewPhotos] = React.useState<PhotoItem[]>([])
  const contentRef = React.useRef<HTMLDivElement | null>(null)
  const previousPageRef = React.useRef(page)

  const sorted = React.useMemo(() => {
    const menuPhotos = (menuData?.allMenus ?? []).flatMap((menu) => {
      const items = menu.images?.length
        ? menu.images
        : menu.thumbnail
          ? [menu.thumbnail]
          : []
      return items.map((image, index) => ({
        id: `menu-${menu.id}-${index}-${image.src}`,
        src: image.src,
        alt: image.alt || menu.title.ko || menu.title.ja || menu.title.en,
        category: 'menu' as const,
        caption: menu.title,
        source: `menu:${menu.id}`,
        sourceType: 'menu',
        createdAt: null,
        order: menu.order ?? 0,
      }))
    })

    return [...photos, ...menuPhotos, ...reviewPhotos].sort((a, b) => {
      const ao = a.order ?? 0
      const bo = b.order ?? 0
      if (ao !== bo) return ao - bo
      const at = a.createdAt ? +new Date(a.createdAt) : 0
      const bt = b.createdAt ? +new Date(b.createdAt) : 0
      return bt - at
    })
  }, [menuData, photos, reviewPhotos])

  React.useEffect(() => {
    let cancelled = false

    void getStoreMenuDataById(storeId, locale)
      .then((data) => {
        if (cancelled) return
        setMenuData(data)
      })
      .catch(() => {
        if (!cancelled) setMenuData(null)
      })

    return () => {
      cancelled = true
    }
  }, [locale, storeId])

  React.useEffect(() => {
    let cancelled = false

    const loadReviewPhotos = async () => {
      const collected: PhotoItem[] = []
      let page = 1
      let totalPages = 1

      do {
        const response = await getStoreReviewsById(storeId, {
          page,
          limit: 50,
          photosOnly: true,
          sort: 'latest',
        })

        if (!response) break

        totalPages = response.totalPages
        for (const review of response.docs) {
          if (!review.images.length) continue
          for (const image of review.images) {
            collected.push({
              id: `review-${review.id}-${image.id}`,
              src: image.src,
              alt: image.alt || review.profile.nickname,
              category: 'review',
              caption: {
                ko: image.alt || review.profile.nickname,
                ja: image.alt || review.profile.nickname,
                en: image.alt || review.profile.nickname,
              },
              source: `review:${review.id}`,
              sourceType: 'review',
              createdAt: review.createdAt,
              order: review.createdAt ? +new Date(review.createdAt) : 0,
            })
          }
        }

        page += 1
      } while (page <= totalPages)

      if (!cancelled) setReviewPhotos(collected)
    }

    void loadReviewPhotos().catch(() => {
      if (!cancelled) setReviewPhotos([])
    })

    return () => {
      cancelled = true
    }
  }, [storeId])

  const counts = React.useMemo(() => {
    const base = { all: sorted.length, store: 0, review: 0, menu: 0, seat: 0 }
    for (const p of sorted) base[p.category] += 1
    return base
  }, [sorted])

  const filtered = React.useMemo(() => {
    if (filter === 'all') return sorted
    return sorted.filter((p) => p.category === filter)
  }, [filter, sorted])

  React.useEffect(() => {
    setPage(1)
  }, [filter])

  React.useEffect(() => {
    if (previousPageRef.current === page) return
    previousPageRef.current = page
    contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [page])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const pageSafe = Math.min(page, totalPages)
  const start = (pageSafe - 1) * pageSize
  const pageItems = filtered.slice(start, start + pageSize)

  const openLightbox = (globalIndex: number) => {
    const item = filtered[globalIndex]
    if (item) {
      onTrackContentInteraction?.('photo_open', {
        category: item.category,
        photo_id: item.id,
        source: item.source,
        source_type: item.sourceType,
      })
    }
    setLightboxIndex(globalIndex)
    setLightboxOpen(true)
  }

  const emptyLabel =
    filter === 'seat'
      ? msg('store.detail.photos.emptySeat')
      : filter === 'menu'
        ? msg('store.detail.photos.emptyMenu')
        : filter === 'review'
          ? msg('store.detail.photos.emptyReview')
          : msg('store.detail.photos.emptyAll')

  return (
    <div ref={contentRef} className="flex flex-col gap-4">
      <Lightbox
        locale={locale}
        msg={msg}
        items={filtered}
        index={lightboxIndex}
        open={lightboxOpen}
        onOpenChange={(next) => setLightboxOpen(next)}
        onIndexChange={(next) => setLightboxIndex(next)}
      />

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.photos.title')}
            </h3>
            <Badge variant="outline" className="ml-auto">
              {counts.all}
              {msg('store.detail.photos.count')}
            </Badge>
          </div>
          <p className="mt-2 text-[15px] text-muted-foreground">
            {msg('store.detail.photos.summary')}
          </p>

          <Separator className="my-4 opacity-60" />

          <div className="flex flex-wrap gap-2">
            {(['all', 'store', 'review', 'menu', 'seat'] as const).map((k) => (
              <Button
                key={k}
                type="button"
                size="sm"
                variant={filter === k ? 'secondary' : 'outline'}
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
                className={cn(
                  'h-8 rounded-full px-3 text-xs bg-card/35',
                  filter === k && 'border-primary/40 bg-primary/15',
                )}
                >
                  <Layers className="h-4 w-4" />
                {categoryLabel(k, msg)}
                <span className="ml-1 text-muted-foreground">
                  {k === 'all' ? counts.all : counts[k]}
                </span>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {pageItems.length === 0 ? (
        <Card className="bg-card/55">
          <CardContent className="p-6">
            <p className="text-[15px] text-muted-foreground">{emptyLabel}</p>
            <div className="mt-3">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 rounded-xl bg-card/35 px-3 text-xs"
                onClick={() => setFilter('all')}
                disabled={filter === 'all'}
              >
                {msg('store.detail.photos.allPhotos')}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {pageItems.map((p) => {
            const caption = p.caption ? t(locale, p.caption) : ''
            const globalIndex = filtered.findIndex((x) => x.id === p.id)
            return (
              <ClickableTile
                key={p.id}
                ariaLabel={msg('store.detail.photos.openPhoto')}
                onClick={() => openLightbox(globalIndex >= 0 ? globalIndex : 0)}
                className="rounded-2xl"
              >
                <div className="overflow-hidden rounded-2xl border border-border bg-background/25 transition-transform duration-200 group-hover:scale-[1.01]">
                  <div className="relative aspect-square w-full bg-background/20">
                    {p.src ? (
                      <img
                        src={p.src}
                        alt={p.alt || caption || ''}
                        className="absolute inset-0 h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="absolute inset-0 grid place-items-center text-muted-foreground">
                        <ImageIcon className="h-7 w-7" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.75),rgba(0,0,0,0.05))]" />
                    <div className="absolute bottom-2 left-2 right-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant={categoryBadgeVariant(p.category)} className="text-[11px]">
                          {categoryLabel(p.category, msg)}
                        </Badge>
                        {p.sourceType ? (
                          <Badge variant="outline" className="text-[11px]">
                            {p.sourceType}
                          </Badge>
                        ) : null}
                      </div>
                      {caption ? (
                        <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                          {caption}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </ClickableTile>
            )
          })}
        </div>
      )}

      <div className="flex items-center justify-center gap-2 pt-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 rounded-xl bg-card/35 px-3 text-xs"
          disabled={pageSafe <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
        >
          {msg('store.detail.photos.prev')}
        </Button>

        <div className="flex items-center gap-1.5">
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .slice(0, 7)
            .map((p) => {
              const active = p === pageSafe
              return (
                <Button
                  key={p}
                  type="button"
                  size="sm"
                  variant={active ? 'secondary' : 'outline'}
                  aria-pressed={active}
                  onClick={() => setPage(p)}
                  className={cn(
                    'h-9 w-9 rounded-xl bg-card/35 px-0 text-xs',
                    active && 'border-primary/40 bg-primary/15',
                  )}
                >
                  {p}
                </Button>
              )
            })}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-9 rounded-xl bg-card/35 px-3 text-xs"
          disabled={pageSafe >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
        >
          {msg('store.detail.photos.next')}
        </Button>
      </div>
    </div>
  )
}
