'use client'

import * as React from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  MapPinned,
  Search,
  Settings2,
  SlidersHorizontal,
  UserCircle2,
  UtensilsCrossed,
} from 'lucide-react'

import { Button } from '@/components/atoms/button'
import { TextInput } from '@/components/atoms/text-input'

type ViewMode = 'card' | 'map'
type OpenState = 'all' | 'open' | 'closed'

declare global {
  interface Window {
    google?: {
      maps?: {
        Map: new (
          element: HTMLElement,
          options: Record<string, unknown>,
        ) => unknown
        Marker: new (options: Record<string, unknown>) => unknown
        SymbolPath: {
          CIRCLE: unknown
        }
      }
    }
  }
}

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

const FALLBACK_MARKERS = [
  { id: 1, x: '32%', y: '35%' },
  { id: 2, x: '54%', y: '29%' },
  { id: 3, x: '61%', y: '40%' },
  { id: 4, x: '74%', y: '35%' },
  { id: 5, x: '69%', y: '63%' },
  { id: 6, x: '84%', y: '54%' },
]

let googleMapsPromise: Promise<void> | null = null

function loadGoogleMapsApi(apiKey: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.google?.maps) return Promise.resolve()
  if (googleMapsPromise) return googleMapsPromise

  googleMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&language=ko&region=JP`
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () =>
      reject(new Error('Google Maps JavaScript API 로딩 실패'))
    document.head.appendChild(script)
  })

  return googleMapsPromise
}

function SliderField({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (next: number) => void
}) {
  const percentage = ((value - 1) / 4) * 100
  return (
    <label className="grid gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        <span className="rounded-full border border-border bg-background/70 px-2 py-0.5 text-[11px] text-foreground">
          {value}
        </span>
      </div>
      <div className="relative h-7">
        <div className="absolute top-1/2 h-1.5 w-full -translate-y-1/2 rounded-full bg-muted" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary transition-all duration-300 ease-out"
          style={{ width: `${percentage}%` }}
        />
        <input
          type="range"
          min={1}
          max={5}
          step={1}
          value={value}
          onChange={(event) => onChange(Number(event.currentTarget.value))}
          className="absolute inset-0 w-full cursor-pointer appearance-none bg-transparent
          [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-primary
          [&::-webkit-slider-thumb]:bg-primary-foreground [&::-webkit-slider-thumb]:shadow-[0_0_0_5px_rgba(224,77,58,0.2)]
          [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full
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
    <label className="grid gap-2">
      <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className="h-10 rounded-xl border border-input bg-background/65 px-3 text-xs text-foreground outline-none transition focus-visible:ring-4 focus-visible:ring-ring"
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
  const [viewMode, setViewMode] = React.useState<ViewMode>('map')
  const [mobileFilterOpen, setMobileFilterOpen] = React.useState(false)
  const [panelCollapsed, setPanelCollapsed] = React.useState(false)
  const [query, setQuery] = React.useState('')
  const [soloLevel, setSoloLevel] = React.useState(3)
  const [talkFreedom, setTalkFreedom] = React.useState(3)
  const [localVibe, setLocalVibe] = React.useState(3)
  const [storeCategory, setStoreCategory] = React.useState(STORE_CATEGORIES[0])
  const [drinkCategory, setDrinkCategory] = React.useState(DRINK_CATEGORIES[0])
  const [priceCategory, setPriceCategory] = React.useState(PRICE_CATEGORIES[0])
  const [openState, setOpenState] = React.useState<OpenState>('all')
  const [mapLoading, setMapLoading] = React.useState(true)
  const [mapError, setMapError] = React.useState<string | null>(null)
  const mapRef = React.useRef<HTMLDivElement | null>(null)

  const resetFilters = () => {
    setQuery('')
    setSoloLevel(3)
    setTalkFreedom(3)
    setLocalVibe(3)
    setStoreCategory(STORE_CATEGORIES[0])
    setDrinkCategory(DRINK_CATEGORIES[0])
    setPriceCategory(PRICE_CATEGORIES[0])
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
        await loadGoogleMapsApi(apiKey)
        if (!mounted || !mapRef.current || !window.google?.maps) return

        const map = new window.google.maps.Map(mapRef.current, {
          center: { lat: 35.6895, lng: 139.6917 },
          zoom: 12,
          disableDefaultUI: true,
          zoomControl: true,
          streetViewControl: false,
          fullscreenControl: false,
          mapTypeControl: false,
          styles: [
            { elementType: 'geometry', stylers: [{ color: '#0f1012' }] },
            {
              elementType: 'labels.text.fill',
              stylers: [{ color: '#a1917a' }],
            },
            {
              elementType: 'labels.text.stroke',
              stylers: [{ color: '#0f1012' }],
            },
            {
              featureType: 'road',
              elementType: 'geometry',
              stylers: [{ color: '#232428' }],
            },
            {
              featureType: 'road.arterial',
              elementType: 'geometry',
              stylers: [{ color: '#2a2c30' }],
            },
            {
              featureType: 'water',
              elementType: 'geometry',
              stylers: [{ color: '#11161b' }],
            },
            {
              featureType: 'poi',
              elementType: 'labels.icon',
              stylers: [{ visibility: 'off' }],
            },
            { featureType: 'transit', stylers: [{ visibility: 'off' }] },
          ],
        })

        const markerIcon = {
          path: window.google.maps.SymbolPath.CIRCLE,
          fillColor: '#e04d3a',
          fillOpacity: 1,
          strokeColor: '#f5eede',
          strokeWeight: 1.5,
          scale: 7,
        }

        ;[
          { lat: 35.693, lng: 139.7004 },
          { lat: 35.6812, lng: 139.7671 },
          { lat: 35.6586, lng: 139.7454 },
          { lat: 35.6721, lng: 139.7636 },
          { lat: 35.706, lng: 139.6503 },
          { lat: 35.689, lng: 139.72 },
        ].forEach((position) => {
          new window.google.maps.Marker({ position, map, icon: markerIcon })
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
  }, [])

  return (
    <main className="dark h-screen overflow-hidden bg-background text-foreground">
      <div className="relative h-full w-full">
        <div className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_16%_14%,color-mix(in_oklab,var(--secondary)_16%,transparent)_0%,transparent_36%),radial-gradient(circle_at_78%_18%,color-mix(in_oklab,var(--primary)_14%,transparent)_0%,transparent_33%),linear-gradient(160deg,#0b0b0c_0%,#121214_58%,#0f0f10_100%)]" />
        <div className="absolute inset-0 z-0 bg-[linear-gradient(rgba(249,233,213,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(249,233,213,0.02)_1px,transparent_1px)] bg-[size:96px_96px]" />

        <header className="absolute top-0 right-0 left-0 z-30 border-b border-border bg-[rgba(14,14,16,0.78)] backdrop-blur-sm">
          <div className="mx-auto flex h-16 w-full items-center justify-between px-4 md:px-6">
            <div className="inline-flex items-center gap-2">
              <UtensilsCrossed className="h-4 w-4 text-primary" />
              <span className="text-lg font-semibold tracking-tight">
                Toku Toku
              </span>
            </div>

            <div className="flex items-center gap-2">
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
            <div ref={mapRef} className="absolute inset-0" />
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_36%_44%,rgba(224,77,58,0.14)_0%,transparent_28%),radial-gradient(circle_at_64%_54%,rgba(224,170,72,0.12)_0%,transparent_28%),linear-gradient(180deg,rgba(15,15,16,0.26)_0%,rgba(11,11,12,0.58)_100%)]" />
            <div className="pointer-events-none absolute top-0 right-0 left-0 h-16 bg-[linear-gradient(to_bottom,rgba(11,11,12,0.42),transparent)]" />
            <div className="pointer-events-none absolute right-0 bottom-0 left-0 h-24 bg-[linear-gradient(to_top,rgba(11,11,12,0.42),transparent)]" />

            {mapLoading || mapError ? (
              <div className="pointer-events-none absolute right-4 bottom-4 rounded-xl border border-border bg-[rgba(18,18,20,0.82)] px-3 py-2 text-[11px] text-muted-foreground backdrop-blur-sm">
                {mapError ? `지도 오류: ${mapError}` : 'Google Maps 로딩 중...'}
              </div>
            ) : (
              <div className="pointer-events-none absolute right-4 bottom-4 rounded-xl border border-border bg-[rgba(18,18,20,0.82)] px-3 py-2 text-[11px] text-muted-foreground backdrop-blur-sm">
                Google Maps 연동됨
              </div>
            )}

            {mapError ? (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="rounded-2xl border border-border bg-[rgba(18,18,20,0.9)] px-5 py-4 text-sm text-muted-foreground">
                  환경변수 `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` 설정 후
                  새로고침하면 지도가 표시됩니다.
                </div>
              </div>
            ) : null}

            {mapLoading || mapError
              ? FALLBACK_MARKERS.map((marker) => (
                  <button
                    key={marker.id}
                    type="button"
                    className="absolute -translate-x-1/2 -translate-y-1/2 transition hover:scale-105"
                    style={{ left: marker.x, top: marker.y }}
                    aria-label={`매장 마커 ${marker.id}`}
                  >
                    <span className="absolute inset-0 -z-10 rounded-full bg-primary/30 blur-md" />
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-primary bg-[rgba(28,14,12,0.92)] text-primary-foreground shadow-[0_8px_28px_rgba(224,77,58,0.4)]">
                      <UtensilsCrossed className="h-4 w-4" />
                    </span>
                  </button>
                ))
              : null}

            {!mapLoading && !mapError ? (
              <div className="absolute right-[26%] bottom-[34%] hidden w-56 rounded-2xl border border-border bg-[rgba(18,18,20,0.9)] p-3 shadow-[0_16px_40px_rgba(0,0,0,0.45)] backdrop-blur-sm lg:block">
                <p className="text-sm font-semibold">이자카야 토쿠</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  ★ 4.6 (128)
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  ¥¥ · 이자카야 · 신주쿠
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <aside
          className={[
            'absolute top-20 bottom-4 left-4 z-20 hidden w-[290px] rounded-2xl border border-border bg-[rgba(18,18,20,0.85)] p-3 shadow-[0_16px_60px_rgba(0,0,0,0.5)] backdrop-blur-md transition-all duration-300 md:block',
            panelCollapsed ? 'translate-x-[-247px]' : 'translate-x-0',
          ].join(' ')}
        >
          <button
            type="button"
            onClick={() => setPanelCollapsed((prev) => !prev)}
            className="absolute -right-3 top-4 inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring"
            aria-label={panelCollapsed ? '필터 패널 펼치기' : '필터 패널 접기'}
          >
            {panelCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>

          <div
            className={
              panelCollapsed
                ? 'pointer-events-none opacity-0'
                : 'opacity-100 transition'
            }
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">필터</h2>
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
                value={soloLevel}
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
                value={talkFreedom}
                onChange={setTalkFreedom}
              />
              <SliderField
                label="로컬 지향"
                value={localVibe}
                onChange={setLocalVibe}
              />

              <div className="grid gap-2">
                <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  현재 운영중 여부
                </span>
                <div className="grid grid-cols-3 gap-2">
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
                        'h-9 rounded-xl border text-xs font-semibold transition',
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

              <div className="flex gap-2 pt-1">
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
                  <Settings2 className="mr-1 h-3.5 w-3.5" />
                  초기화
                </Button>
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
                  value={soloLevel}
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
