'use client'

import * as React from 'react'

import { useMainContext } from '@/context/MainContext'
import {
  FUKUOKA_CENTER,
  GOOGLE_MAPS_DARK_STYLES,
  GOOGLE_MAPS_DEFAULT_ZOOM,
  loadGoogleMapsApi,
} from '@/config/google-maps'
import type { AppLocale } from '@/i18n/locales'
import type { StoreCard } from '@/components/organisms/discovery-card-list'

type DiscoveryMapViewProps = {
  locale: AppLocale
}

type MapStore = {
  id: string
  name: string
  imageUrl: string
  rating: number
  priceLabel: string
  openStatusLabel: string
  lat: number
  lng: number
}

const MAP_TEXT = {
  ko: {
    rating: '평점',
    price: '가격대',
    openStatus: '영업 상태',
    open: '영업중',
    closed: '영업 종료',
    unavailable: '시간 정보 없음',
  },
  ja: {
    rating: '評価',
    price: '価格帯',
    openStatus: '営業状態',
    open: '営業中',
    closed: '営業終了',
    unavailable: '営業時間情報なし',
  },
  en: {
    rating: 'Rating',
    price: 'Price',
    openStatus: 'Open',
    open: 'Open',
    closed: 'Closed',
    unavailable: 'Hours unavailable',
  },
} as const

function getLocaleText(locale: AppLocale) {
  return MAP_TEXT[locale] ?? MAP_TEXT.ko
}

function getStoreName(store: any, locale: AppLocale): string {
  return (
    store.name?.[locale] ||
    store.name?.ko ||
    store.name?.ja ||
    store.name?.en ||
    store.imageSeed ||
    'Store'
  )
}

function parseNumber(value: unknown): number | null {
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function buildMapStores(
  stores: StoreCard[],
  locale: AppLocale,
): MapStore[] {
  const mapped: Array<MapStore | null> = stores
    .map((store) => {
      const lat = parseNumber(store.coordinates?.lat)
      const lng = parseNumber(store.coordinates?.lng)
      if (lat == null || lng == null) return null

      const openStatusLabel: string =
        store.hasOpeningHours === false
          ? getLocaleText(locale).unavailable
          : store.openState === 'open'
            ? getLocaleText(locale).open
            : getLocaleText(locale).closed

      return {
        id: store.id,
        name: getStoreName(store, locale),
        imageUrl: store.imageUrl || '',
        rating: store.rating,
        priceLabel: store.priceCategory || store.priceAvg || '-',
        openStatusLabel,
        lat,
        lng,
      }
    })
  return mapped.filter((store): store is MapStore => store !== null)
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function shortenPriceLabel(price: string): string {
  const trimmed = price.trim()
  if (!trimmed) return '-'
  return trimmed.replaceAll('엔', '円')
}

function createMarkerIcon(store: MapStore): Record<string, unknown> {
  const googleMaps = window.google!.maps!
  const price = shortenPriceLabel(store.priceLabel)
  const text = `${store.rating.toFixed(1)} · ${price}`
  const width = Math.max(128, Math.min(220, 72 + text.length * 6))
  const height = 44
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" ry="16" fill="#121417" stroke="#f2c66d" stroke-width="2"/>
      <circle cx="22" cy="22" r="11" fill="#f2c66d"/>
      <text x="22" y="26" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#111111">${escapeXml(store.rating.toFixed(1))}</text>
      <text x="42" y="18" font-family="Arial, sans-serif" font-size="11" font-weight="700" fill="#f7f1e6">${escapeXml(price)}</text>
      <text x="42" y="31" font-family="Arial, sans-serif" font-size="9" fill="#a9a9a9">${escapeXml(text)}</text>
    </svg>
  `

  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new googleMaps.Size(width, height),
    anchor: new googleMaps.Point(width / 2, height),
  }
}

function buildInfoWindowContent(store: MapStore, locale: AppLocale): HTMLElement {
  const text = getLocaleText(locale)
  const root = document.createElement('div')
  root.style.width = '260px'
  root.style.overflow = 'hidden'
  root.style.borderRadius = '16px'
  root.style.background = '#101114'
  root.style.color = '#f7f7f7'
  root.style.boxShadow = '0 18px 44px rgba(0, 0, 0, 0.35)'

  const image = document.createElement('img')
  image.src = store.imageUrl || `https://placehold.co/520x320/png?text=${encodeURIComponent(store.name)}`
  image.alt = store.name
  image.style.display = 'block'
  image.style.width = '100%'
  image.style.height = '140px'
  image.style.objectFit = 'cover'
  image.loading = 'lazy'
  root.appendChild(image)

  const body = document.createElement('div')
  body.style.padding = '12px 14px 14px'
  root.appendChild(body)

  const title = document.createElement('div')
  title.textContent = store.name
  title.style.fontSize = '15px'
  title.style.fontWeight = '700'
  title.style.lineHeight = '1.35'
  title.style.marginBottom = '10px'
  body.appendChild(title)

  const rows: Array<[string, string]> = [
    [text.rating, store.rating.toFixed(1)],
    [text.price, store.priceLabel],
    [text.openStatus, store.openStatusLabel],
  ]

  for (const [label, value] of rows) {
    const row = document.createElement('div')
    row.style.display = 'flex'
    row.style.alignItems = 'center'
    row.style.justifyContent = 'space-between'
    row.style.gap = '12px'
    row.style.padding = '6px 0'
    row.style.borderTop = '1px solid rgba(255, 255, 255, 0.08)'

    const left = document.createElement('span')
    left.textContent = label
    left.style.fontSize = '11px'
    left.style.color = '#a9a9a9'
    left.style.flex = '0 0 auto'

    const right = document.createElement('span')
    right.textContent = value
    right.style.fontSize = '12px'
    right.style.fontWeight = '700'
    right.style.textAlign = 'right'
    right.style.flex = '1 1 auto'
    right.style.overflow = 'hidden'
    right.style.textOverflow = 'ellipsis'
    right.style.whiteSpace = 'nowrap'

    row.appendChild(left)
    row.appendChild(right)
    body.appendChild(row)
  }

  return root
}

function getValidStores(stores: StoreCard[], locale: AppLocale) {
  return buildMapStores(stores, locale)
}

export function DiscoveryMapView({ locale }: DiscoveryMapViewProps) {
  const { stores } = useMainContext()
  const [mapLoading, setMapLoading] = React.useState(true)
  const [mapError, setMapError] = React.useState<string | null>(null)
  const mapRef = React.useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = React.useRef<any>(null)
  const markersRef = React.useRef<any[]>([])
  const infoWindowRef = React.useRef<any>(null)
  const mapKey = React.useMemo(() => `map-${locale}`, [locale])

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
        const googleMaps = window.google.maps

        mapInstanceRef.current = new googleMaps.Map(mapRef.current, {
          center: FUKUOKA_CENTER,
          zoom: GOOGLE_MAPS_DEFAULT_ZOOM,
          disableDefaultUI: true,
          zoomControl: true,
          streetViewControl: false,
          fullscreenControl: false,
          mapTypeControl: false,
          styles: GOOGLE_MAPS_DARK_STYLES,
        })

        if (!infoWindowRef.current) {
          infoWindowRef.current = new googleMaps.InfoWindow()
        }

        setMapLoading(false)
      } catch (error) {
        if (!mounted) return
        setMapError(
          error instanceof Error ? error.message : '지도를 불러오지 못했습니다.',
        )
        setMapLoading(false)
      }
    }

    setupMap()
    return () => {
      mounted = false
    }
  }, [locale])

  React.useEffect(() => {
    if (!mapInstanceRef.current || !window.google?.maps) return
    const googleMaps = window.google.maps

    markersRef.current.forEach((marker) => marker.setMap(null))
    markersRef.current = []
    infoWindowRef.current?.close?.()

    const mapStores = getValidStores(stores, locale)
    if (!mapStores.length) {
      mapInstanceRef.current.setCenter(FUKUOKA_CENTER)
      mapInstanceRef.current.setZoom(GOOGLE_MAPS_DEFAULT_ZOOM)
      return
    }

    const bounds = new googleMaps.LatLngBounds()

    for (const store of mapStores) {
      const position = { lat: store.lat, lng: store.lng }
      const marker = new googleMaps.Marker({
        map: mapInstanceRef.current,
        position,
        title: store.name,
        icon: createMarkerIcon(store),
      })

      marker.addListener('click', () => {
        const infoWindow = infoWindowRef.current
        if (!infoWindow) return

        infoWindow.setContent(buildInfoWindowContent(store, locale))
        infoWindow.open({
          map: mapInstanceRef.current,
          anchor: marker,
          shouldFocus: false,
        })
      })

      markersRef.current.push(marker)
      bounds.extend(position)
    }

    if (mapStores.length === 1) {
      mapInstanceRef.current.setCenter({
        lat: mapStores[0]!.lat,
        lng: mapStores[0]!.lng,
      })
      mapInstanceRef.current.setZoom(15)
    } else {
      mapInstanceRef.current.fitBounds(bounds, 64)
    }
  }, [stores, locale, mapLoading])

  return (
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
              환경변수 `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` 설정 후 새로고침하면 지도가 표시됩니다.
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
