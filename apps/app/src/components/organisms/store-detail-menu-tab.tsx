'use client'

import * as React from 'react'
import {
  ChefHat,
  ChevronLeft,
  ChevronRight,
  GlassWater,
  Image as ImageIcon,
  Sparkles,
  Tags,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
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

type LocalizedText = { ko: string; ja: string; en: string }

export type StoreMenuGroupModel = {
  id: string
  order: number
  title: LocalizedText
  description?: LocalizedText
}

export type StoreMenuItemModel = {
  id: string
  order: number
  group: string // group id
  type: 'food' | 'drink' | 'party'
  is_signature?: boolean
  is_popular?: boolean
  categories: string[]
  thumbnail?: { src: string; alt?: string } | null
  images?: Array<{ src: string; alt?: string }> | null
  title: LocalizedText
  description?: LocalizedText
  price_text?: string | null
  price_amount?: number | null
  currency?: 'JPY' | 'KRW' | 'USD' | null
  price_note?: string | null
}

type FilterKey =
  | 'all'
  | 'signature'
  | 'popular'
  | 'food'
  | 'drink'
  | 'party'
  | `cat:${string}`

function t(locale: AppLocale, value: LocalizedText | undefined) {
  if (!value) return ''
  return value[locale] || value.ko || value.ja || value.en
}

function formatCurrency(currency: StoreMenuItemModel['currency']) {
  switch (currency) {
    case 'JPY':
      return '¥'
    case 'KRW':
      return '₩'
    case 'USD':
      return '$'
    default:
      return ''
  }
}

function formatPrice(item: StoreMenuItemModel) {
  if (item.price_text && item.price_text.trim().length > 0)
    return item.price_text
  if (typeof item.price_amount === 'number') {
    const symbol = formatCurrency(item.currency)
    return symbol
      ? `${symbol}${item.price_amount.toLocaleString()}`
      : `${item.price_amount.toLocaleString()}`
  }
  return null
}

function typeLabel(type: StoreMenuItemModel['type']) {
  switch (type) {
    case 'food':
      return '음식'
    case 'drink':
      return '술'
    case 'party':
      return '코스'
  }
}

function getMenuImages(item: StoreMenuItemModel) {
  if (item.images && item.images.length > 0) return item.images
  if (item.thumbnail?.src) return [{ src: item.thumbnail.src, alt: item.thumbnail.alt }]
  return []
}

function typeIcon(type: StoreMenuItemModel['type']) {
  switch (type) {
    case 'food':
      return <ChefHat className="h-4 w-4" />
    case 'drink':
      return <GlassWater className="h-4 w-4" />
    case 'party':
      return <Tags className="h-4 w-4" />
  }
}

function Clickable({
  onClick,
  children,
  className,
  ariaLabel,
}: {
  onClick: () => void
  children: React.ReactNode
  className?: string
  ariaLabel?: string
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
        'cursor-pointer outline-none focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
    >
      {children}
    </div>
  )
}

function Chip({
  active,
  children,
  onClick,
  className,
  ariaLabel,
}: {
  active: boolean
  children: React.ReactNode
  onClick: () => void
  className?: string
  ariaLabel?: string
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? 'secondary' : 'outline'}
      aria-pressed={active}
      aria-label={ariaLabel}
      onClick={onClick}
      className={cn(
        'h-8 rounded-full px-3 text-xs',
        active && 'border-primary/40 bg-primary/15 text-foreground',
        !active && 'bg-card/40',
        className,
      )}
    >
      {children}
    </Button>
  )
}

function MenuThumb({
  thumbnail,
  title,
}: {
  thumbnail?: StoreMenuItemModel['thumbnail']
  title: string
}) {
  if (thumbnail?.src) {
    return (
      <div className="relative h-full w-full overflow-hidden">
        <img
          src={thumbnail.src}
          alt={thumbnail.alt || title}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
      </div>
    )
  }

  return (
    <div className="grid h-full w-full place-items-center text-muted-foreground">
      <ImageIcon className="h-7 w-7" />
    </div>
  )
}

function MenuItemRow({
  locale,
  item,
  onOpen,
}: {
  locale: AppLocale
  item: StoreMenuItemModel
  onOpen: (item: StoreMenuItemModel) => void
}) {
  const title = t(locale, item.title)
  const desc = t(locale, item.description)
  const price = formatPrice(item)

  return (
    <Clickable
      onClick={() => onOpen(item)}
      ariaLabel={`${title} 상세 열기`}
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
                  시그니처
                </Badge>
              ) : null}
              {item.is_popular ? (
                <Badge
                  variant="secondary"
                  className="w-fit border border-border/70"
                >
                  인기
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
                    가격 문의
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

function SignatureCard({
  locale,
  item,
  onOpen,
}: {
  locale: AppLocale
  item: StoreMenuItemModel
  onOpen: (item: StoreMenuItemModel) => void
}) {
  const title = t(locale, item.title)
  const desc = t(locale, item.description)
  const price = formatPrice(item)

  return (
    <Clickable
      onClick={() => onOpen(item)}
      ariaLabel={`${title} 상세 열기`}
      className="transition hover:bg-card/35 rounded-2xl"
    >
      <Card className="bg-card/55">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="relative aspect-square w-[44%] min-w-[168px] shrink-0 self-start overflow-hidden rounded-2xl border border-border bg-background/20">
              <MenuThumb thumbnail={item.thumbnail} title={title} />
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.08),rgba(0,0,0,0.35))]" />
              {item.is_signature || item.is_popular ? (
                <div className="pointer-events-none absolute left-2 top-2 flex flex-col gap-1">
                  {item.is_signature ? (
                    <Badge className="w-fit bg-primary/18 text-primary border border-primary/30">
                      <Sparkles className="mr-1 h-3.5 w-3.5" />
                      시그니처
                    </Badge>
                  ) : null}
                  {item.is_popular ? (
                    <Badge
                      variant="secondary"
                      className="w-fit border border-border/70"
                    >
                      인기
                    </Badge>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="line-clamp-2 text-lg font-semibold">{title}</p>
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
                  <p className="text-sm text-muted-foreground">가격 문의</p>
                )}
                {item.price_note ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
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

function MenuDetailDialog({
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
          <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-background/20">
            {count > 0 ? (
              <img
                src={images[idx]?.src}
                alt={images[idx]?.alt || title || 'menu image'}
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
                    시그니처
                  </Badge>
                ) : null}
                {menu?.is_popular ? (
                  <Badge variant="secondary" className="w-fit border border-border/70">
                    인기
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
                  aria-label="이전 이미지"
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="absolute right-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full bg-card/70 backdrop-blur-sm"
                  onClick={goNext}
                  aria-label="다음 이미지"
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
                        aria-label={`${i + 1}번째 이미지`}
                      />
                    ))}
                  </div>
                </div>
              </>
            ) : null}
          </div>

          <div className="p-6">
            <DialogHeader className="gap-2">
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
                    가격 문의
                  </Badge>
                )}
              </div>
              {menu?.price_note ? (
                <p className="text-sm text-muted-foreground">{menu.price_note}</p>
              ) : null}
            </DialogHeader>

            {desc ? (
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                {desc}
              </p>
            ) : (
              <p className="mt-4 text-[15px] text-muted-foreground">
                설명 정보가 아직 없어요.
              </p>
            )}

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

export function StoreDetailMenuTab({
  locale,
  menuGroups,
  menus,
}: {
  locale: AppLocale
  menuGroups: StoreMenuGroupModel[]
  menus: StoreMenuItemModel[]
}) {
  const groupsSorted = React.useMemo(() => {
    return [...menuGroups].sort((a, b) => a.order - b.order)
  }, [menuGroups])

  const menusSorted = React.useMemo(() => {
    return [...menus].sort((a, b) => a.order - b.order)
  }, [menus])

  const dynamicCategories = React.useMemo(() => {
    const set = new Set<string>()
    for (const item of menusSorted) {
      for (const c of item.categories) set.add(c)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [menusSorted])

  const [filter, setFilter] = React.useState<FilterKey>('all')
  const [selectedMenu, setSelectedMenu] = React.useState<StoreMenuItemModel | null>(null)

  const signatureMenus = React.useMemo(() => {
    return menusSorted.filter((m) => m.is_signature)
  }, [menusSorted])

  const popularMenus = React.useMemo(() => {
    return menusSorted.filter((m) => m.is_popular)
  }, [menusSorted])

  const filteredMenus = React.useMemo(() => {
    return menusSorted.filter((m) => {
      if (filter === 'all') return true
      if (filter === 'signature') return Boolean(m.is_signature)
      if (filter === 'popular') return Boolean(m.is_popular)
      if (filter === 'food') return m.type === 'food'
      if (filter === 'drink') return m.type === 'drink'
      if (filter === 'party') return m.type === 'party'
      if (filter.startsWith('cat:')) {
        const cat = filter.slice('cat:'.length)
        return m.categories.includes(cat)
      }
      return true
    })
  }, [menusSorted, filter])

  const groupToMenus = React.useMemo(() => {
    const map = new Map<string, StoreMenuItemModel[]>()
    for (const g of groupsSorted) map.set(g.id, [])
    for (const item of filteredMenus) {
      const list = map.get(item.group)
      if (list) list.push(item)
    }
    for (const [k, list] of map.entries()) {
      list.sort((a, b) => a.order - b.order)
      map.set(k, list)
    }
    return map
  }, [filteredMenus, groupsSorted])

  const groupRefs = React.useMemo(() => {
    const refs: Record<string, React.RefObject<HTMLDivElement | null>> = {}
    for (const g of groupsSorted) refs[g.id] = React.createRef<HTMLDivElement>()
    return refs
  }, [groupsSorted])

  const scrollToGroup = (id: string) => {
    const el = groupRefs[id]?.current
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="flex flex-col gap-4">
      <MenuDetailDialog
        locale={locale}
        menu={selectedMenu}
        open={selectedMenu != null}
        onOpenChange={(next) => {
          if (!next) setSelectedMenu(null)
        }}
      />

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">시그니처 메뉴</h3>
            <Badge variant="outline" className="ml-auto">
              {signatureMenus.length}개
            </Badge>
          </div>

          {signatureMenus.length === 0 ? (
            <p className="mt-3 text-[15px] text-muted-foreground">
              시그니처 메뉴 정보를 준비 중입니다.
            </p>
          ) : (
            <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
              {signatureMenus.slice(0, 4).map((item) => (
                <SignatureCard
                  key={item.id}
                  locale={locale}
                  item={item}
                  onOpen={setSelectedMenu}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">인기 메뉴</h3>
            <Badge variant="outline" className="ml-auto">
              {popularMenus.length}개
            </Badge>
          </div>

          {popularMenus.length === 0 ? (
            <p className="mt-3 text-[15px] text-muted-foreground">
              인기 메뉴 정보를 준비 중입니다.
            </p>
          ) : (
            <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
              {popularMenus.slice(0, 4).map((item) => (
                <SignatureCard
                  key={item.id}
                  locale={locale}
                  item={item}
                  onOpen={setSelectedMenu}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card/55">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">필터</h3>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
              전체
            </Chip>
            <Chip
              active={filter === 'signature'}
              onClick={() => setFilter('signature')}
            >
              시그니처
            </Chip>
            <Chip
              active={filter === 'popular'}
              onClick={() => setFilter('popular')}
            >
              인기
            </Chip>
            <Chip active={filter === 'food'} onClick={() => setFilter('food')}>
              음식
            </Chip>
            <Chip
              active={filter === 'drink'}
              onClick={() => setFilter('drink')}
            >
              술
            </Chip>
            <Chip
              active={filter === 'party'}
              onClick={() => setFilter('party')}
            >
              코스
            </Chip>
          </div>

          {dynamicCategories.length > 0 ? (
            <>
              <Separator className="my-4 opacity-60" />
              <div className="flex flex-wrap gap-2">
                {dynamicCategories.map((c) => (
                  <Chip
                    key={c}
                    active={filter === `cat:${c}`}
                    onClick={() =>
                      setFilter((prev) =>
                        prev === `cat:${c}` ? 'all' : `cat:${c}`,
                      )
                    }
                    ariaLabel={`${c} 필터`}
                  >
                    {c}
                  </Chip>
                ))}
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <div className="sticky top-[56px] z-10 -mx-4 border-y border-border bg-[rgba(14,14,16,0.78)] px-4 py-2 backdrop-blur-sm md:-mx-6 md:px-6">
        <div className="flex items-center gap-2 overflow-x-auto">
          {groupsSorted.map((g) => (
            <Button
              key={g.id}
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 shrink-0 rounded-full bg-card/35 px-3 text-xs hover:bg-card/55"
              onClick={() => scrollToGroup(g.id)}
            >
              {t(locale, g.title) || '섹션'}
            </Button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-5">
        {groupsSorted.map((g) => {
          const list = groupToMenus.get(g.id) ?? []
          const title = t(locale, g.title)
          const desc = t(locale, g.description)

          return (
            <section
              key={g.id}
              ref={groupRefs[g.id] as React.RefObject<HTMLDivElement>}
              className="scroll-mt-32"
            >
              <div className="mb-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-base font-semibold">{title}</h4>
                  {desc ? (
                    <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
                  ) : null}
                </div>
                <Badge variant="outline" className="shrink-0">
                  {list.length}개
                </Badge>
              </div>

              {list.length === 0 ? (
                <Card className="bg-card/55">
                  <CardContent className="p-5">
                    <p className="text-[15px] text-muted-foreground">
                      현재 필터에 해당하는 메뉴가 없어요.
                    </p>
                    <div className="mt-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-xl px-2.5 text-xs bg-card/40"
                        onClick={() => setFilter('all')}
                      >
                        필터 초기화
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid items-start gap-2.5 md:grid-cols-2">
                  {list.map((item) => (
                    <MenuItemRow
                      key={item.id}
                      locale={locale}
                      item={item}
                      onOpen={setSelectedMenu}
                    />
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
