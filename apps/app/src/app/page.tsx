'use client'

import * as React from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Languages,
  MapPinned,
  Search,
  Settings2,
  SlidersHorizontal,
  UserCircle2,
  UtensilsCrossed,
} from 'lucide-react'

import { Button } from '@/components/atoms/button'
import { TextInput } from '@/components/atoms/text-input'
import {
  FUKUOKA_CENTER,
  GOOGLE_MAPS_DARK_STYLES,
  GOOGLE_MAPS_DEFAULT_ZOOM,
  loadGoogleMapsApi,
} from '@/config/google-maps'
import { useI18n } from '@/i18n/i18nProvider'

type ViewMode = 'card' | 'map'
type OpenState = 'all' | 'open' | 'closed'

const STORE_CATEGORIES = ['전체', '이자카야', '야키토리', '선술집', '사케바']
const DRINK_CATEGORIES = ['전체', '사케', '하이볼', '맥주', '소주', '와인']
const PRICE_CATEGORIES = [
  '전체',
  '0엔 ~ 1,000엔',
  '1,000엔 ~ 3,000엔',
  '3,000엔 ~ 5,000엔',
  '5,000엔 ~ 10,000엔',
  '1만엔 ~ 5만엔',
  '5만엔 이상',
]

function SliderField({
  label,
  enabled,
  value,
  onToggle,
  onChange,
}: {
  label: string
  enabled: boolean
  value: number
  onToggle: (next: boolean) => void
  onChange: (next: number) => void
}) {
  const percentage = ((value - 1) / 4) * 100
  return (
    <label className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggle(!enabled)}
            className={[
              'h-6 rounded-md border px-1.5 text-[10px] font-semibold transition',
              !enabled
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-background/70 text-muted-foreground hover:bg-card',
            ].join(' ')}
          >
            전체
          </button>
          <span className="rounded-full border border-border bg-background/70 px-1.5 py-0.5 text-[10px] text-foreground">
            {enabled ? value : '-'}
          </span>
        </div>
      </div>
      <div className="relative h-6">
        <div className="absolute top-1/2 h-1 w-full -translate-y-1/2 rounded-full bg-muted" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary transition-all duration-300 ease-out"
          style={{ width: enabled ? `${percentage}%` : '0%' }}
        />
        <input
          type="range"
          min={1}
          max={5}
          step={1}
          value={value}
          onChange={(event) => {
            if (!enabled) onToggle(true)
            onChange(Number(event.currentTarget.value))
          }}
          className="absolute inset-0 w-full cursor-pointer appearance-none bg-transparent
          [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-primary
          [&::-webkit-slider-thumb]:bg-primary-foreground [&::-webkit-slider-thumb]:shadow-[0_0_0_4px_rgba(224,77,58,0.18)]
          [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full
          [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-primary [&::-moz-range-thumb]:bg-primary-foreground"
        />
      </div>
      <div className="flex justify-between px-0.5 text-[10px] text-muted-foreground">
        <span>1</span>
        <span>2</span>
        <span>3</span>
        <span>4</span>
        <span>5</span>
      </div>
    </label>
  )
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: string[]
  onChange: (next: string) => void
}) {
  return (
    <label className="grid gap-1.5">
      <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="h-9 rounded-lg border border-input bg-background/65 px-2.5 text-xs text-foreground outline-none transition focus-visible:ring-4 focus-visible:ring-ring"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function HomePage() {
  const { locale, setLocale } = useI18n()
  const [viewMode, setViewMode] = React.useState<ViewMode>('map')
  const [languageMenuOpen, setLanguageMenuOpen] = React.useState(false)
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false)
  const [panelCollapsed, setPanelCollapsed] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [soloLevelEnabled, setSoloLevelEnabled] = React.useState(false)
  const [talkFreedomEnabled, setTalkFreedomEnabled] = React.useState(false)
  const [localVibeEnabled, setLocalVibeEnabled] = React.useState(false)
  const [soloLevel, setSoloLevel] = React.useState(3)
  const [talkFreedom, setTalkFreedom] = React.useState(3)
  const [localVibe, setLocalVibe] = React.useState(3)
  const [storeCategory, setStoreCategory] = React.useState<string>(STORE_CATEGORIES[0] ?? '전체')
  const [drinkCategory, setDrinkCategory] = React.useState<string>(DRINK_CATEGORIES[0] ?? '전체')
  const [priceCategory, setPriceCategory] = React.useState<string>(PRICE_CATEGORIES[0] ?? '전체')
  const [openState, setOpenState] = React.useState<OpenState>('all')
  const [mapLoading, setMapLoading] = React.useState(true)
  const [mapError, setMapError] = React.useState<string | null>(null)
  const mapRef = React.useRef<HTMLDivElement | null>(null)
  const mapKey = React.useMemo(() => `map-${locale}`, [locale])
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

  const resetFilters = () => {
    setQuery('')
    setSoloLevelEnabled(false)
    setTalkFreedomEnabled(false)
    setLocalVibeEnabled(false)
    setSoloLevel(3)
    setTalkFreedom(3)
    setLocalVibe(3)
    setStoreCategory(STORE_CATEGORIES[0] ?? '전체')
    setDrinkCategory(DRINK_CATEGORIES[0] ?? '전체')
    setPriceCategory(PRICE_CATEGORIES[0] ?? '전체')
    setOpenState('all')
  }

  React.useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    if (!apiKey) {
      setMapError('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY가 설정되지 않았습니다.')
      setMapLoading(false)
      return
    }

    let mounted = true
    const setupMap = async () => {
      try {
        setMapLoading(true)
        setMapError(null)
        await loadGoogleMapsApi(apiKey, locale)
        if (!mounted || !mapRef.current || !window.google?.maps) return

        new window.google.maps.Map(mapRef.current, {
          center: FUKUOKA_CENTER,
          zoom: GOOGLE_MAPS_DEFAULT_ZOOM,
          disableDefaultUI: true,
          zoomControl: true,
          streetViewControl: false,
          fullscreenControl: false,
          mapTypeControl: false,
          styles: GOOGLE_MAPS_DARK_STYLES,
        })

        setMapLoading(false)
      } catch (error) {
        if (!mounted) return
        setMapError(
          error instanceof Error
            ? error.message
            : '지도를 불러오지 못했습니다.',
        )
        setMapLoading(false)
      }
    }

    setupMap()
    return () => {
      mounted = false
    }
  }, [locale])

  return (
    <main className="dark h-screen overflow-hidden bg-background text-foreground">
      <div className="relative h-full w-full">
        <header className="absolute top-0 right-0 left-0 z-30 border-b border-border bg-[rgba(14,14,16,0.78)] backdrop-blur-sm">
          <div className="mx-auto flex h-16 w-full items-center justify-between px-4 md:px-6">
            <div className="inline-flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-primary" />
              <span className="text-lg font-semibold tracking-tight">
                Toku Toku
              </span>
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
                          setLocale(item.key as 'ko' | 'en' | 'ja')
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
                onClick={() => setViewMode('card')}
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
                onClick={() => setViewMode('map')}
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
                onClick={() => setMobileFilterOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-[rgba(18,18,20,0.8)] text-foreground transition hover:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring md:hidden"
                aria-label="필터 열기"
              >
                <SlidersHorizontal className="h-4 w-4 text-secondary" />
              </button>
            </div>
          </div>
        </header>

        <section className="absolute inset-0 z-10 pt-16">
          <div className="relative h-full w-full overflow-hidden">
            <div key={mapKey} ref={mapRef} className="absolute inset-0" />
            {mapLoading ? (
              <div className="pointer-events-none absolute right-4 bottom-4 rounded-xl border border-border bg-[rgba(18,18,20,0.82)] px-3 py-2 text-[11px] text-muted-foreground backdrop-blur-sm">
                Google Maps 로딩 중...
              </div>
            ) : null}

            {mapError ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="rounded-2xl border border-border bg-[rgba(18,18,20,0.9)] px-5 py-4 text-sm text-muted-foreground">
                  Error...
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <aside
          className={[
            'absolute top-20 bottom-4 left-4 z-20 w-[272px]',
            panelCollapsed ? 'translate-x-[-247px]' : 'translate-x-0',
          ].join(' ')}
        >
          <button
            type="button"
            onClick={() => setPanelCollapsed((prev) => !prev)}
            className="absolute -right-3 top-2 z-90 inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            aria-label={panelCollapsed ? '필터 패널 펼치기' : '필터 패널 접기'}
          >
            {panelCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
          <div className="overflow-y-auto rounded-2xl border border-border bg-[rgba(18,18,20,0.85)] p-2.5 shadow-[0_16px_60px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all duration-300 md:block">
            <div
              className={
                panelCollapsed
                  ? 'pointer-events-none opacity-0'
                  : 'opacity-100 transition'
              }
            >
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-semibold">필터</h2>
              </div>

              <div className="grid gap-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <TextInput
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder="매장명, 설명, 분위기, 태그"
                    className="h-9 rounded-lg bg-background/65 pl-8 text-xs"
                  />
                </div>

              <SliderField
                label="혼술 레벨"
                enabled={soloLevelEnabled}
                value={soloLevel}
                onToggle={setSoloLevelEnabled}
                onChange={setSoloLevel}
              />
                <SelectField
                  label="가게 범주"
                  value={storeCategory}
                  options={STORE_CATEGORIES}
                  onChange={setStoreCategory}
                />
                <SelectField
                  label="술 범주"
                  value={drinkCategory}
                  options={DRINK_CATEGORIES}
                  onChange={setDrinkCategory}
                />
                <SelectField
                  label="가격 범주"
                  value={priceCategory}
                  options={PRICE_CATEGORIES}
                  onChange={setPriceCategory}
                />
              <SliderField
                label="대화 참여 자유도"
                enabled={talkFreedomEnabled}
                value={talkFreedom}
                onToggle={setTalkFreedomEnabled}
                onChange={setTalkFreedom}
              />
              <SliderField
                label="로컬 지향"
                enabled={localVibeEnabled}
                value={localVibe}
                onToggle={setLocalVibeEnabled}
                onChange={setLocalVibe}
              />

                <div className="grid gap-1.5">
                  <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    현재 운영중 여부
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { key: 'all', label: '전체' },
                      { key: 'open', label: '운영중' },
                      { key: 'closed', label: '휴무' },
                    ].map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={openState === item.key}
                        onClick={() => setOpenState(item.key as OpenState)}
                        className={[
                          'h-8 rounded-lg border text-[11px] font-semibold transition',
                          openState === item.key
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background/65 text-foreground hover:bg-card',
                        ].join(' ')}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-1.5 pt-0.5">
                  <Button
                    type="button"
                    className="h-9 flex-1 rounded-lg text-[11px]"
                  >
                    검색
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 flex-1 rounded-lg text-[11px]"
                    onClick={resetFilters}
                  >
                    <Settings2 className="mr-1 h-3 w-3" />
                    초기화
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </aside>

        {mobileFilterOpen ? (
          <div className="absolute inset-0 z-40 md:hidden">
            <button
              type="button"
              onClick={() => setMobileFilterOpen(false)}
              className="absolute inset-0 bg-black/50"
              aria-label="필터 닫기"
            />
            <div className="absolute right-0 bottom-0 left-0 rounded-t-[1.25rem] border-t border-border bg-[rgba(18,18,20,0.95)] p-4">
              <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-muted" />
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold">필터</h2>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  className="text-xs text-muted-foreground"
                >
                  닫기
                </button>
              </div>
              <div className="grid gap-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <TextInput
                    value={query}
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder="매장명, 설명, 분위기, 태그"
                    className="h-10 rounded-xl bg-background/65 pl-9 text-xs"
                  />
                </div>
                <SliderField
                  label="혼술 레벨"
                  enabled={soloLevelEnabled}
                  value={soloLevel}
                  onToggle={setSoloLevelEnabled}
                  onChange={setSoloLevel}
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    className="h-10 flex-1 rounded-xl text-xs"
                  >
                    검색
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 flex-1 rounded-xl text-xs"
                    onClick={resetFilters}
                  >
                    초기화
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  )
}
