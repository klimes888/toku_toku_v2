'use client'

import * as React from 'react'
import { MoonStar, SunMedium } from 'lucide-react'

import { useMainContext } from '@/context/MainContext'
import {
  FUKUOKA_CENTER,
  GOOGLE_MAPS_DEFAULT_ZOOM,
  GOOGLE_MAPS_DARK_STYLES,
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
  matchVector?: StoreCard['matchVector']
  lat: number
  lng: number
}

type PlacedMapStore = MapStore & {
  displayLat: number
  displayLng: number
}

type MarkerRecord = {
  store: PlacedMapStore
  marker: any
  width: number
  height: number
}

type MapTheme = 'light' | 'dark'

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

function distanceMeters(
  left: { lat: number; lng: number },
  right: { lat: number; lng: number },
): number {
  const earthRadius = 6371000
  const lat1 = (left.lat * Math.PI) / 180
  const lat2 = (right.lat * Math.PI) / 180
  const deltaLat = ((right.lat - left.lat) * Math.PI) / 180
  const deltaLng = ((right.lng - left.lng) * Math.PI) / 180

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(deltaLng / 2) ** 2
  return 2 * earthRadius * Math.asin(Math.sqrt(a))
}

function distributeNearbyStores(stores: MapStore[]): PlacedMapStore[] {
  const clusterRadiusMeters = 28
  const sorted = [...stores].sort((left, right) => {
    if (left.lat !== right.lat) return left.lat - right.lat
    if (left.lng !== right.lng) return left.lng - right.lng
    return left.id.localeCompare(right.id)
  })

  const clusters: MapStore[][] = []

  for (const store of sorted) {
    const targetCluster = clusters.find((cluster) => {
      return cluster.some(
        (member) =>
          distanceMeters(
            { lat: member.lat, lng: member.lng },
            { lat: store.lat, lng: store.lng },
          ) <= clusterRadiusMeters,
      )
    })

    if (targetCluster) {
      targetCluster.push(store)
    } else {
      clusters.push([store])
    }
  }

  const placed: PlacedMapStore[] = []

  for (const cluster of clusters) {
    if (cluster.length === 1) {
      const store = cluster[0]
      if (!store) continue
      placed.push({
        ...store,
        displayLat: store.lat,
        displayLng: store.lng,
      })
      continue
    }

    const baseLat =
      cluster.reduce((sum, store) => sum + store.lat, 0) / cluster.length
    const baseLng =
      cluster.reduce((sum, store) => sum + store.lng, 0) / cluster.length
    const baseLatRad = (baseLat * Math.PI) / 180
    const lngScale = Math.max(0.35, Math.cos(baseLatRad))
    const angleStep = 2.399963229728653

    cluster.forEach((store, index) => {
      if (!store) return
      const ring = Math.floor(index / 6)
      const slot = index % 6
      const radialMeters = 18 + ring * 14
      const angle = index * angleStep + slot * 0.35
      const latOffset = (Math.sin(angle) * radialMeters) / 111320
      const lngOffset = (Math.cos(angle) * radialMeters) / (111320 * lngScale)

      placed.push({
        ...store,
        displayLat: baseLat + latOffset,
        displayLng: baseLng + lngOffset,
      })
    })
  }

  return placed
}

function buildMapStores(stores: StoreCard[], locale: AppLocale): MapStore[] {
  const mapped: Array<MapStore | null> = stores.map((store) => {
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
      matchVector: store.matchVector,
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

function shortenMarkerText(value: string, maxLength: number = 15): string {
  const trimmed = value.trim()
  if (trimmed.length <= maxLength) return trimmed
  return `${trimmed.slice(0, maxLength)}...`
}

function getMarkerIconMetrics(
  store: MapStore,
  theme: MapTheme,
  locale: AppLocale = 'ko',
): {
  width: number
  height: number
  icon: Record<string, unknown>
} {
  const googleMaps = window.google!.maps!
  const price = shortenPriceLabel(store.priceLabel)
  const ratePrice = `${store.rating.toFixed(1)} · ${price}`
  const width = Math.max(168, Math.min(260, 112 + ratePrice.length * 6))
  const height = 56
  const bubbleX = 24
  const bubbleY = 4
  const bubbleWidth = width - bubbleX - 8
  const bubbleHeight = 44
  const arrowTipX = 10
  const arrowTipY = 28
  const isDark = theme === 'dark'
  const bubbleFill = isDark ? '#111114' : '#fff9f0'
  const bubbleStroke = isDark ? '#f2c66d' : '#d0b89a'
  const pinFill = isDark ? '#f2c66d' : '#c96a3a'
  const pinText = isDark ? '#111111' : '#ffffff'
  const titleFill = isDark ? '#f7f1e6' : '#3a3128'
  const priceFill = isDark ? '#a9a9a9' : '#8a7a68'
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <polygon points="${arrowTipX},${arrowTipY} ${bubbleX},${arrowTipY - 9} ${bubbleX},${arrowTipY + 9}" fill="${bubbleFill}" stroke="${bubbleStroke}" stroke-width="1" stroke-linejoin="round"/>
      <rect x="${bubbleX}" y="${bubbleY}" width="${bubbleWidth}" height="${bubbleHeight}" rx="16" ry="16" fill="${bubbleFill}" stroke="${bubbleStroke}" stroke-width="1"/>
      <circle cx="${bubbleX + 20}" cy="${bubbleY + 22}" r="11" fill="${pinFill}"/>
      <text x="${bubbleX + 20}" y="${bubbleY + 26}" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="${pinText}">${escapeXml(store.rating.toFixed(1))}</text>
      <text x="${bubbleX + 40}" y="${bubbleY + 19}" font-family="Arial, sans-serif" font-size="12" font-weight="700" fill="${titleFill}">${escapeXml(shortenMarkerText(store.name || ''))}</text>
      <text x="${bubbleX + 40}" y="${bubbleY + 33}" font-family="Arial, sans-serif" font-size="10" fill="${priceFill}">${escapeXml(shortenMarkerText(price))}</text>
    </svg>
  `

  const icon = {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new googleMaps.Size(width, height),
    anchor: new googleMaps.Point(arrowTipX, arrowTipY),
  }

  return { width, height, icon }
}

function buildInfoWindowContent(
  store: MapStore,
  locale: AppLocale,
): HTMLElement {
  const text = getLocaleText(locale)
  const root = document.createElement('div')
  root.style.width = '420px'
  root.style.overflow = 'hidden'
  root.style.borderRadius = '22px'
  root.style.background = '#101114'
  root.style.color = '#f7f7f7'
  root.style.boxShadow = '0 24px 72px rgba(0, 0, 0, 0.48)'

  const headerLink = document.createElement('a')
  headerLink.href = `/store/${store.id}`
  headerLink.style.display = 'block'
  headerLink.style.textDecoration = 'none'
  headerLink.style.color = 'inherit'
  root.appendChild(headerLink)

  const image = document.createElement('img')
  image.src =
    store.imageUrl ||
    `https://placehold.co/520x320/png?text=${encodeURIComponent(store.name)}`
  image.alt = store.name
  image.style.display = 'block'
  image.style.width = '100%'
  image.style.height = '220px'
  image.style.objectFit = 'cover'
  image.loading = 'lazy'
  headerLink.appendChild(image)

  const body = document.createElement('div')
  body.style.padding = '18px 20px 20px'
  root.appendChild(body)

  const title = document.createElement('a')
  title.href = `/store/${store.id}`
  title.textContent = store.name
  title.style.display = 'block'
  title.style.textDecoration = 'none'
  title.style.color = '#f7f7f7'
  title.style.fontSize = '20px'
  title.style.fontWeight = '700'
  title.style.lineHeight = '1.35'
  title.style.marginBottom = '14px'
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
    row.style.padding = '10px 0'
    row.style.borderTop = '1px solid rgba(255, 255, 255, 0.08)'

    const left = document.createElement('span')
    left.textContent = label
    left.style.fontSize = '12px'
    left.style.color = '#a6a6a6'
    left.style.fontWeight = '500'
    left.style.flex = '0 0 auto'

    const right = document.createElement('span')
    right.textContent = value
    right.style.fontSize = '13px'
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

  if (store.matchVector?.length) {
    const tagTitle = document.createElement('div')
    tagTitle.textContent = 'Match tags'
    tagTitle.style.marginTop = '14px'
    tagTitle.style.marginBottom = '8px'
    tagTitle.style.fontSize = '11px'
    tagTitle.style.fontWeight = '700'
    tagTitle.style.letterSpacing = '0.04em'
    tagTitle.style.textTransform = 'uppercase'
    tagTitle.style.color = '#a9a9a9'
    body.appendChild(tagTitle)

    const tagWrap = document.createElement('div')
    tagWrap.style.display = 'flex'
    tagWrap.style.flexWrap = 'wrap'
    tagWrap.style.gap = '8px'
    body.appendChild(tagWrap)

    for (const item of store.matchVector.slice(0, 6)) {
      if (!item) continue
      const chip = document.createElement('span')
      chip.textContent = `${item.label} ${(item.score * 100).toFixed(0)}%`
      chip.style.display = 'inline-flex'
      chip.style.alignItems = 'center'
      chip.style.border = '1px solid rgba(242, 198, 109, 0.45)'
      chip.style.borderRadius = '999px'
      chip.style.padding = '6px 10px'
      chip.style.fontSize = '11px'
      chip.style.fontWeight = '700'
      chip.style.color = '#f7f1e6'
      chip.style.background = 'rgba(242, 198, 109, 0.08)'
      tagWrap.appendChild(chip)
    }
  }

  return root
}

function getValidStores(stores: StoreCard[], locale: AppLocale) {
  return distributeNearbyStores(buildMapStores(stores, locale))
}

function projectToWorld(lat: number, lng: number) {
  const siny = Math.sin((lat * Math.PI) / 180)
  const clamped = Math.min(Math.max(siny, -0.9999), 0.9999)
  return {
    x: 256 * (0.5 + lng / 360),
    y: 256 * (0.5 - Math.log((1 + clamped) / (1 - clamped)) / (4 * Math.PI)),
  }
}

function projectToPixel(
  lat: number,
  lng: number,
  zoom: number,
  center: { lat: number; lng: number },
  mapWidth: number,
  mapHeight: number,
) {
  const scale = 2 ** zoom
  const world = projectToWorld(lat, lng)
  const centerWorld = projectToWorld(center.lat, center.lng)
  return {
    x: (world.x - centerWorld.x) * scale + mapWidth / 2,
    y: (world.y - centerWorld.y) * scale + mapHeight / 2,
  }
}

function getMarkerRect(
  pixel: { x: number; y: number },
  width: number,
  height: number,
) {
  return {
    left: pixel.x - width / 2,
    top: pixel.y - height,
    right: pixel.x + width / 2,
    bottom: pixel.y,
    width,
    height,
    area: width * height,
  }
}

function getIntersectionArea(
  a: ReturnType<typeof getMarkerRect>,
  b: ReturnType<typeof getMarkerRect>,
) {
  const left = Math.max(a.left, b.left)
  const right = Math.min(a.right, b.right)
  const top = Math.max(a.top, b.top)
  const bottom = Math.min(a.bottom, b.bottom)
  const overlapWidth = right - left
  const overlapHeight = bottom - top
  if (overlapWidth <= 0 || overlapHeight <= 0) return 0
  return overlapWidth * overlapHeight
}

function updateMarkerVisibility(
  map: any,
  mapElement: HTMLDivElement,
  markers: MarkerRecord[],
) {
  const zoom = Number(map.getZoom?.() ?? GOOGLE_MAPS_DEFAULT_ZOOM)
  const center = map.getCenter?.()
  if (!center) return

  const centerLat = Number(center.lat?.() ?? center.lat ?? FUKUOKA_CENTER.lat)
  const centerLng = Number(center.lng?.() ?? center.lng ?? FUKUOKA_CENTER.lng)
  const mapWidth = mapElement.clientWidth
  const mapHeight = mapElement.clientHeight
  if (!mapWidth || !mapHeight) return

  const ranked = [...markers].sort((left, right) => {
    if (right.store.rating !== left.store.rating) {
      return right.store.rating - left.store.rating
    }
    if (right.store.priceLabel.length !== left.store.priceLabel.length) {
      return left.store.priceLabel.length - right.store.priceLabel.length
    }
    return left.store.id.localeCompare(right.store.id)
  })

  const visibleRects: Array<ReturnType<typeof getMarkerRect>> = []
  for (const record of ranked) {
    const pixel = projectToPixel(
      record.store.displayLat,
      record.store.displayLng,
      zoom,
      { lat: centerLat, lng: centerLng },
      mapWidth,
      mapHeight,
    )
    const rect = getMarkerRect(pixel, record.width, record.height)

    let shouldHide = false
    for (const visibleRect of visibleRects) {
      const overlap = getIntersectionArea(rect, visibleRect)
      const overlapRatio = overlap / Math.min(rect.area, visibleRect.area)
      if (overlapRatio >= 1 / 3) {
        shouldHide = true
        break
      }
    }

    record.marker.setVisible?.(!shouldHide)
    if (!shouldHide) {
      visibleRects.push(rect)
    }
  }
}

export function DiscoveryMapView({ locale }: DiscoveryMapViewProps) {
  const { stores } = useMainContext()
  const [mapLoading, setMapLoading] = React.useState(true)
  const [mapError, setMapError] = React.useState<string | null>(null)
  const [mapTheme, setMapTheme] = React.useState<MapTheme>('light')
  const mapRef = React.useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = React.useRef<any>(null)
  const markersRef = React.useRef<MarkerRecord[]>([])
  const infoWindowRef = React.useRef<any>(null)
  const mapKey = React.useMemo(() => `map-${locale}`, [locale])
  const mapStyles = mapTheme === 'dark' ? GOOGLE_MAPS_DARK_STYLES : undefined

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
          styles: mapStyles,
        })

        if (!infoWindowRef.current) {
          infoWindowRef.current = new googleMaps.InfoWindow()
        }

        mapInstanceRef.current.addListener('click', () => {
          infoWindowRef.current?.close?.()
        })

        mapInstanceRef.current.addListener('idle', () => {
          if (!mapRef.current) return
          updateMarkerVisibility(
            mapInstanceRef.current,
            mapRef.current,
            markersRef.current,
          )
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

  React.useEffect(() => {
    if (!mapInstanceRef.current) return
    mapInstanceRef.current.setOptions({
      styles: mapStyles,
    })
  }, [mapStyles])

  React.useEffect(() => {
    if (!mapInstanceRef.current || !window.google?.maps) return
    const googleMaps = window.google.maps

    markersRef.current.forEach((record) => record.marker.setMap(null))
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
      const position = { lat: store.displayLat, lng: store.displayLng }
      const { width, height, icon } = getMarkerIconMetrics(
        store,
        mapTheme,
        locale,
      )
      const marker = new googleMaps.Marker({
        map: mapInstanceRef.current,
        position,
        title: store.name,
        icon,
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

      markersRef.current.push({
        store,
        marker,
        width,
        height,
      })
      bounds.extend(position)
    }

    if (mapStores.length === 1) {
      mapInstanceRef.current.setCenter({
        lat: mapStores[0]!.displayLat,
        lng: mapStores[0]!.displayLng,
      })
      mapInstanceRef.current.setZoom(15)
    } else {
      mapInstanceRef.current.fitBounds(bounds, 64)
    }

    if (mapRef.current) {
      updateMarkerVisibility(
        mapInstanceRef.current,
        mapRef.current,
        markersRef.current,
      )
    }
  }, [stores, locale, mapLoading, mapTheme])

  return (
    <section className="absolute inset-0 z-10 pt-16">
      <div className="relative h-full w-full overflow-hidden">
        <div key={mapKey} ref={mapRef} className="absolute inset-0" />
        <div className="absolute right-3 top-3 z-20">
          <button
            type="button"
            onClick={() =>
              setMapTheme((current) => (current === 'light' ? 'dark' : 'light'))
            }
            className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-white/90 px-3 text-[12px] font-semibold text-stone-800 shadow-[0_10px_28px_rgba(0,0,0,0.12)] backdrop-blur-sm transition hover:bg-white"
            aria-label={mapTheme === 'light' ? '다크 모드로 전환' : '밝은 모드로 전환'}
          >
            {mapTheme === 'light' ? (
              <>
                <MoonStar className="h-4 w-4 text-stone-700" />
                다크
              </>
            ) : (
              <>
                <SunMedium className="h-4 w-4 text-amber-500" />
                라이트
              </>
            )}
          </button>
        </div>
        {mapLoading ? (
          <div className="pointer-events-none absolute right-4 bottom-4 rounded-xl border border-border bg-[rgba(18,18,20,0.82)] px-3 py-2 text-[11px] text-muted-foreground backdrop-blur-sm">
            Google Maps Loding...
          </div>
        ) : null}

        {mapError ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="rounded-2xl border border-border bg-[rgba(18,18,20,0.9)] px-5 py-4 text-sm text-muted-foreground">
              Something Error
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
