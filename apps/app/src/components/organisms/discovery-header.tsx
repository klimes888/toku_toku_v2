'use client'

import * as React from 'react'
import {
  Compass,
  Languages,
  MapPinned,
  SlidersHorizontal,
  UserCircle2,
  UtensilsCrossed,
} from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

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
  return (
    <header className="absolute top-0 right-0 left-0 z-30 border-b border-border bg-[rgba(14,14,16,0.78)] backdrop-blur-sm">
      <div className="mx-auto flex h-14 w-full items-center justify-between px-4 md:px-6">
        <div className="inline-flex items-center gap-2">
          <UtensilsCrossed className="h-4 w-4 text-primary" />
          <span className="text-base font-semibold tracking-tight">Toku Toku</span>
        </div>

        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1.5 px-2 text-xs">
                <Languages className="h-4 w-4 text-secondary" />
                {locale.toUpperCase()}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-[140px] bg-card/95 backdrop-blur-sm border-border/60">
              <DropdownMenuRadioGroup
                value={locale}
                onValueChange={(next) => onChangeLocale(next as AppLocale)}
              >
                <DropdownMenuRadioItem value="ko">한국어</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="ja">日本語</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <Tabs value={viewMode} onValueChange={(v) => onChangeViewMode(v as ViewMode)}>
            <TabsList className="h-8">
              <TabsTrigger value="card" className="gap-1.5 px-2 text-xs">
                <Compass className="h-4 w-4" />
                직접 찾기
              </TabsTrigger>
              <TabsTrigger value="map" className="gap-1.5 px-2 text-xs">
                <MapPinned className="h-4 w-4" />
                지도 보기
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button variant="outline" size="icon" className="h-8 w-8">
            <UserCircle2 className="h-4 w-4 text-secondary" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 md:hidden"
            onClick={onOpenMobileFilter}
            aria-label="필터 열기"
          >
            <SlidersHorizontal className="h-4 w-4 text-secondary" />
          </Button>
        </div>
      </div>
    </header>
  )
}
