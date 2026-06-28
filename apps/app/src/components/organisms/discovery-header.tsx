'use client'

import * as React from 'react'
import {
  Compass,
  Languages,
  MapPinned,
  Moon,
  SlidersHorizontal,
  Sun,
  UtensilsCrossed,
} from 'lucide-react'
import { useTheme } from 'next-themes'

import type { AppLocale } from '@/i18n/locales'
import { AppHeader } from '@/components/organisms/app-header'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AccountMenu } from '@/components/organisms/account-menu'

type ViewMode = 'card' | 'map'

type DiscoveryHeaderProps = {
  viewMode: ViewMode
  onChangeViewMode: (next: ViewMode) => void
  locale: AppLocale
  onChangeLocale: (next: AppLocale) => void
  onOpenMobileFilter: () => void
}

export function DiscoveryHeader({
  viewMode,
  onChangeViewMode,
  locale,
  onChangeLocale,
  onOpenMobileFilter,
}: DiscoveryHeaderProps) {
  const { resolvedTheme, theme, setTheme } = useTheme()
  const [isMounted, setIsMounted] = React.useState(false)

  React.useEffect(() => {
    setIsMounted(true)
  }, [])

  const activeTheme = resolvedTheme ?? theme ?? 'system'
  const isDark = activeTheme === 'dark'

  const handleToggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark')
  }

  return (
    <AppHeader
      variant="discovery"
      left={
        <div className="inline-flex items-center gap-2">
          <UtensilsCrossed className="h-4 w-4 text-primary" />
          <span className="text-base font-semibold tracking-tight">
            Toku Toku
          </span>
        </div>
      }
      right={
        <>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-2 text-xs"
              >
                <Languages className="h-4 w-4 text-secondary" />
                {locale.toUpperCase()}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-[140px] bg-card/95 backdrop-blur-sm border-border/60"
            >
              <DropdownMenuRadioGroup
                value={locale}
                onValueChange={(next) => onChangeLocale(next as AppLocale)}
              >
                <DropdownMenuRadioItem value="ko">한국어</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="en">
                  English
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="ja">日本語</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={handleToggleTheme}
            aria-label="테마 전환"
            disabled={!isMounted}
          >
            {isMounted && isDark ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </Button>

          <Tabs
            value={viewMode}
            onValueChange={(v) => onChangeViewMode(v as ViewMode)}
          >
            <TabsList className="h-10">
              <TabsTrigger value="card" className="gap-1.5 py-2 px-2 text-xs">
                <Compass className="h-4 w-4" />
                직접 찾기
              </TabsTrigger>
              <TabsTrigger value="map" className="gap-1.5 px-2 py-2 text-xs">
                <MapPinned className="h-4 w-4" />
                지도 보기
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <AccountMenu triggerClassName="h-8 w-8" />
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 md:hidden"
            onClick={onOpenMobileFilter}
            aria-label="필터 열기"
          >
            <SlidersHorizontal className="h-4 w-4 text-secondary" />
          </Button>
        </>
      }
    />
  )
}
