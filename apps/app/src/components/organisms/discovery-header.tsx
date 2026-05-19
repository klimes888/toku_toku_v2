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
  const [languageMenuOpen, setLanguageMenuOpen] = React.useState(false)
  const languageMenuRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!languageMenuRef.current) return
      if (!languageMenuRef.current.contains(event.target as Node)) {
        setLanguageMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header className="absolute top-0 right-0 left-0 z-30 border-b border-border bg-[rgba(14,14,16,0.78)] backdrop-blur-sm">
      <div className="mx-auto flex h-16 w-full items-center justify-between px-4 md:px-6">
        <div className="inline-flex items-center gap-2">
          <UtensilsCrossed className="h-4 w-4 text-primary" />
          <span className="text-lg font-semibold tracking-tight">Toku Toku</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative" ref={languageMenuRef}>
            <button
              type="button"
              onClick={() => setLanguageMenuOpen((prev) => !prev)}
              aria-expanded={languageMenuOpen}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-[rgba(18,18,20,0.8)] px-2.5 text-xs font-semibold text-foreground transition hover:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            >
              <Languages className="h-3.5 w-3.5 text-secondary" />
              {locale.toUpperCase()}
            </button>
            {languageMenuOpen ? (
              <div className="absolute top-11 right-0 z-50 grid min-w-[140px] gap-1 rounded-xl border border-border bg-[rgba(18,18,20,0.96)] p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-sm">
                {[
                  { key: 'ko', label: '한국어' },
                  { key: 'en', label: 'English' },
                  { key: 'ja', label: '日本語' },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      onChangeLocale(item.key as AppLocale)
                      setLanguageMenuOpen(false)
                    }}
                    className={[
                      'h-8 rounded-lg px-2 text-left text-xs font-semibold transition',
                      locale === item.key
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground hover:bg-card',
                    ].join(' ')}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            aria-pressed={viewMode === 'card'}
            onClick={() => onChangeViewMode('card')}
            className={[
              'inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring',
              viewMode === 'card'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-[rgba(18,18,20,0.8)] text-foreground hover:bg-card',
            ].join(' ')}
          >
            <Compass className="h-3.5 w-3.5" />
            직접 찾기
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'map'}
            onClick={() => onChangeViewMode('map')}
            className={[
              'inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring',
              viewMode === 'map'
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-[rgba(18,18,20,0.8)] text-foreground hover:bg-card',
            ].join(' ')}
          >
            <MapPinned className="h-3.5 w-3.5" />
            지도 보기
          </button>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-[rgba(18,18,20,0.8)] text-foreground transition hover:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
          >
            <UserCircle2 className="h-4 w-4 text-secondary" />
          </button>
          <button
            type="button"
            onClick={onOpenMobileFilter}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-[rgba(18,18,20,0.8)] text-foreground transition hover:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring md:hidden"
            aria-label="필터 열기"
          >
            <SlidersHorizontal className="h-4 w-4 text-secondary" />
          </button>
        </div>
      </div>
    </header>
  )
}
