'use client'

import * as React from 'react'
import { Sparkles, Tags } from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import { useI18n } from '@/i18n/i18nProvider'
import { getStoreMenuDataById } from '@/actions/store.actions'
import type { StoreViewTrackerContentType } from '@/hooks/use-store-view-event-tracker'
import { cn } from '@/lib/utils'
import type { StoreDetailMenuData } from '@/lib/store-detail-menu-mapper'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

import { MenuDetailDialog } from '@/components/organisms/store-detail-menu/menu-detail-dialog'
import { MenuItemRow } from '@/components/organisms/store-detail-menu/menu-item-row'
import { SignatureCard } from '@/components/organisms/store-detail-menu/signature-card'
import { t } from '@/components/organisms/store-detail-menu/menu-utils'
import type { StoreMenuItemModel } from '@/components/organisms/store-detail-menu/types'

type FilterKey =
  | 'all'
  | 'signature'
  | 'popular'
  | 'food'
  | 'drink'
  | 'party'
  | `cat:${string}`

const menuDataCache = new Map<string, StoreDetailMenuData>()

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

function matchesFilter(item: StoreMenuItemModel, filter: FilterKey): boolean {
  if (filter === 'all') return true
  if (filter === 'signature') return Boolean(item.is_signature)
  if (filter === 'popular') return Boolean(item.is_popular)
  if (filter === 'food') return item.type === 'food'
  if (filter === 'drink') return item.type === 'drink'
  if (filter === 'party') return item.type === 'party'
  if (filter.startsWith('cat:')) {
    const cat = filter.slice('cat:'.length)
    return item.categories.includes(cat)
  }
  return true
}

function EmptyState({
  message,
  actionLabel,
  onAction,
}: {
  message: string
  actionLabel?: string
  onAction?: () => void
}) {
  return (
    <Card className="bg-card/55">
      <CardContent className="p-5">
        <p className="text-[15px] text-muted-foreground">{message}</p>
        {onAction && actionLabel ? (
          <div className="mt-3">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 rounded-xl px-2.5 text-xs bg-card/40"
              onClick={onAction}
            >
              {actionLabel}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function StoreDetailMenuTab({
  storeId,
  locale,
  onTrackContentInteraction,
}: {
  storeId: string
  locale: AppLocale
  onTrackContentInteraction?: (
    type: StoreViewTrackerContentType,
    payload?: Record<string, unknown>,
  ) => void
}) {
  const { t: msg } = useI18n()
  const [menuData, setMenuData] = React.useState<StoreDetailMenuData | null>(
    null,
  )
  const [status, setStatus] = React.useState<
    'idle' | 'loading' | 'ready' | 'error'
  >('idle')
  const [reloadKey, setReloadKey] = React.useState(0)
  const [filter, setFilter] = React.useState<FilterKey>('all')
  const [selectedMenu, setSelectedMenu] =
    React.useState<StoreMenuItemModel | null>(null)

  const handleOpenMenu = React.useCallback(
    (item: StoreMenuItemModel) => {
      setSelectedMenu(item)
      onTrackContentInteraction?.('menu_detail_view', {
        categories: item.categories,
        menu_id: item.id,
        menu_title: t(locale, item.title),
        menu_type: item.type,
      })
    },
    [locale, onTrackContentInteraction],
  )

  React.useEffect(() => {
    let cancelled = false
    const cacheKey = `${storeId}:${locale}`
    const cached = menuDataCache.get(cacheKey)

    if (cached) {
      setMenuData(cached)
      setStatus('ready')
      return () => {
        cancelled = true
      }
    }

    setStatus('loading')
    setMenuData(null)

    void getStoreMenuDataById(storeId, locale)
      .then((data) => {
        if (cancelled) return
        if (!data) {
          setStatus('error')
          return
        }
        menuDataCache.set(cacheKey, data)
        setMenuData(data)
        setStatus('ready')
      })
      .catch(() => {
        if (cancelled) return
        setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [locale, reloadKey, storeId])

  const data = menuData ?? {
    allMenus: [],
    groups: [],
    standaloneMenus: [],
  }

  const groupsSorted = React.useMemo(() => {
    return [...data.groups].sort((a, b) => a.order - b.order)
  }, [data.groups])

  const allMenusSorted = React.useMemo(() => {
    return [...data.allMenus].sort((a, b) => a.order - b.order)
  }, [data.allMenus])

  const dynamicCategories = React.useMemo(() => {
    const set = new Set<string>()
    for (const item of allMenusSorted) {
      for (const c of item.categories) set.add(c)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [allMenusSorted])

  const signatureMenus = React.useMemo(
    () => allMenusSorted.filter((m) => m.is_signature),
    [allMenusSorted],
  )
  const popularMenus = React.useMemo(
    () => allMenusSorted.filter((m) => m.is_popular),
    [allMenusSorted],
  )

  const filteredGroups = React.useMemo(() => {
    return groupsSorted
      .map((group) => ({
        ...group,
        menus: group.menus.filter((item) => matchesFilter(item, filter)),
      }))
      .filter((group) => group.menus.length > 0)
  }, [groupsSorted, filter])

  const filteredStandaloneMenus = React.useMemo(
    () => data.standaloneMenus.filter((item) => matchesFilter(item, filter)),
    [data.standaloneMenus, filter],
  )

  const filteredAnyMenus =
    filteredGroups.length > 0 || filteredStandaloneMenus.length > 0

  const groupRefs = React.useMemo(() => {
    const refs: Record<string, React.RefObject<HTMLDivElement | null>> = {}
    for (const group of groupsSorted) {
      refs[group.id] = React.createRef<HTMLDivElement>()
    }
    if (data.standaloneMenus.length > 0) {
      refs.standalone = React.createRef<HTMLDivElement>()
    }
    return refs
  }, [data.standaloneMenus.length, groupsSorted])

  const scrollToGroup = (id: string) => {
    const el = groupRefs[id]?.current
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  if (status === 'loading' || status === 'idle') {
    return <EmptyState message={msg('store.detail.menu.loading')} />
  }

  if (status === 'error') {
    return (
      <EmptyState
        message={msg('store.detail.menu.error')}
        actionLabel={msg('store.detail.menu.retry')}
        onAction={() => {
          setReloadKey((value) => value + 1)
        }}
      />
    )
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

      <Card className="bg-white/92 shadow-sm dark:bg-card/55 dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.menu.signatureTitle')}
            </h3>
            <Badge variant="outline">
              {signatureMenus.length}
              {msg('store.detail.menu.countSuffix')}
            </Badge>
          </div>

          {signatureMenus.length === 0 ? (
            <p className="mt-3 text-[15px] text-muted-foreground">
              {msg('store.detail.menu.signaturePending')}
            </p>
          ) : (
            <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
              {signatureMenus.map((item) => (
                <SignatureCard
                  key={item.id}
                  locale={locale}
                  item={item}
                  onOpen={handleOpenMenu}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-white/92 shadow-sm dark:bg-card/55 dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.menu.popularTitle')}
            </h3>
            <Badge variant="outline" className="ml-auto">
              {popularMenus.length}
              {msg('store.detail.menu.countSuffix')}
            </Badge>
          </div>

          {popularMenus.length === 0 ? (
            <p className="mt-3 text-[15px] text-muted-foreground">
              {msg('store.detail.menu.popularPending')}
            </p>
          ) : (
            <div className="mt-3 grid items-start gap-3 lg:grid-cols-2">
              {popularMenus.map((item) => (
                <SignatureCard
                  key={item.id}
                  locale={locale}
                  item={item}
                  onOpen={handleOpenMenu}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="bg-white/92 shadow-sm dark:bg-card/55 dark:shadow-[0_12px_40px_rgba(0,0,0,0.3)]">
        <CardContent className="p-5">
          <div className="flex items-center gap-2">
            <Tags className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold">
              {msg('store.detail.menu.filterTitle')}
            </h3>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <Chip active={filter === 'all'} onClick={() => setFilter('all')}>
              {msg('store.detail.menu.all')}
            </Chip>
            <Chip
              active={filter === 'signature'}
              onClick={() => setFilter('signature')}
            >
              {msg('store.detail.menu.signature')}
            </Chip>
            <Chip
              active={filter === 'popular'}
              onClick={() => setFilter('popular')}
            >
              {msg('store.detail.menu.popular')}
            </Chip>
            <Chip active={filter === 'food'} onClick={() => setFilter('food')}>
              {msg('store.detail.menu.food')}
            </Chip>
            <Chip
              active={filter === 'drink'}
              onClick={() => setFilter('drink')}
            >
              {msg('store.detail.menu.drink')}
            </Chip>
            <Chip
              active={filter === 'party'}
              onClick={() => setFilter('party')}
            >
              {msg('store.detail.menu.party')}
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
                    ariaLabel={msg('store.detail.menu.filterAria').replace(
                      '{label}',
                      c,
                    )}
                  >
                    {c}
                  </Chip>
                ))}
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      {filteredAnyMenus ? (
        <div className="sticky top-[56px] z-10 -mx-4 border-y border-border/60 bg-background/92 px-4 py-2 backdrop-blur-sm dark:border-border dark:bg-[rgba(14,14,16,0.78)] md:-mx-6 md:px-6">
          <div className="flex items-center gap-2 overflow-x-auto">
            {groupsSorted
              .filter((group) =>
                filteredGroups.some((visible) => visible.id === group.id),
              )
              .map((g) => (
                <Button
                  key={g.id}
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 shrink-0 rounded-full bg-white px-3 text-xs text-foreground shadow-sm hover:bg-slate-50 dark:bg-card/35 dark:text-white dark:hover:bg-card/55"
                  onClick={() => scrollToGroup(g.id)}
                >
                  {t(locale, g.title) || msg('store.detail.menu.section')}
                </Button>
              ))}
            {filteredStandaloneMenus.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-8 shrink-0 rounded-full bg-white px-3 text-xs text-foreground shadow-sm hover:bg-slate-50 dark:bg-card/35 dark:text-white dark:hover:bg-card/55"
                onClick={() => scrollToGroup('standalone')}
              >
                {msg('store.detail.menu.standaloneTitle')}
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {!filteredAnyMenus ? (
        <EmptyState
          message={msg('store.detail.menu.emptyFiltered')}
          actionLabel={msg('store.detail.menu.resetFilter')}
          onAction={() => setFilter('all')}
        />
      ) : (
        <div className="flex flex-col gap-5">
          {filteredGroups.map((group) => {
            const title = t(locale, group.title)
            const desc = t(locale, group.description)

            return (
              <section
                key={group.id}
                ref={groupRefs[group.id] as React.RefObject<HTMLDivElement>}
                className="scroll-mt-32"
              >
                <div className="mb-3 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-base font-semibold">{title}</h4>
                    {desc ? (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {desc}
                      </p>
                    ) : null}
                  </div>
                  <Badge variant="outline" className="shrink-0">
                    {group.menus.length}
                    {msg('store.detail.menu.countSuffix')}
                  </Badge>
                </div>

                <div className="grid items-start gap-2.5 md:grid-cols-2">
                  {group.menus.map((item) => (
                    <MenuItemRow
                      key={item.id}
                      locale={locale}
                      item={item}
                      onOpen={handleOpenMenu}
                    />
                  ))}
                </div>
              </section>
            )
          })}

          {filteredStandaloneMenus.length > 0 ? (
            <section
              ref={groupRefs.standalone as React.RefObject<HTMLDivElement>}
              className="scroll-mt-32"
            >
              <div className="mb-3 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-base font-semibold">
                    {msg('store.detail.menu.standaloneTitle')}
                  </h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {msg('store.detail.menu.standaloneDesc')}
                  </p>
                </div>
                <Badge variant="outline" className="shrink-0">
                  {filteredStandaloneMenus.length}
                  {msg('store.detail.menu.countSuffix')}
                </Badge>
              </div>

              <div className="grid items-start gap-2.5 md:grid-cols-2">
                {filteredStandaloneMenus.map((item) => (
                  <MenuItemRow
                    key={item.id}
                    locale={locale}
                    item={item}
                    onOpen={handleOpenMenu}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  )
}
