'use client'

import * as React from 'react'

import {
  FUKUOKA_CENTER,
  GOOGLE_MAPS_DARK_STYLES,
  GOOGLE_MAPS_DEFAULT_ZOOM,
  loadGoogleMapsApi,
} from '@/config/google-maps'
import type { AppLocale } from '@/i18n/locales'

type DiscoveryMapViewProps = {
  locale: AppLocale
}

export function DiscoveryMapView({ locale }: DiscoveryMapViewProps) {
  const [mapLoading, setMapLoading] = React.useState(true)
  const [mapError, setMapError] = React.useState<string | null>(null)
  const mapRef = React.useRef<HTMLDivElement | null>(null)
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
        setMapError(error instanceof Error ? error.message : '지도를 불러오지 못했습니다.')
        setMapLoading(false)
      }
    }

    setupMap()
    return () => {
      mounted = false
    }
  }, [locale])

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
