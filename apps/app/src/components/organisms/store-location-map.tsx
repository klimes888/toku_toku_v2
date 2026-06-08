'use client'

import * as React from 'react'
import { Landmark } from 'lucide-react'

import type { AppLocale } from '@/i18n/locales'
import {
  GOOGLE_MAPS_DEFAULT_ZOOM,
  GOOGLE_MAPS_LIGHT_DETAIL_STYLES,
  loadGoogleMapsApi,
} from '@/config/google-maps'

type StoreLocationMapProps = {
  locale: AppLocale
  coordinates?: {
    lat: number | null
    lng: number | null
  } | null
  name: string
}

function createViewportBounds(
  lat: number,
  lng: number,
  googleMaps: NonNullable<NonNullable<typeof window.google>['maps']>,
) {
  const latDelta = 0.012
  const lngDelta = 0.016
  const bounds = new googleMaps.LatLngBounds()
  bounds.extend({ lat: lat - latDelta, lng: lng - lngDelta })
  bounds.extend({ lat: lat + latDelta, lng: lng + lngDelta })
  return bounds
}

export function StoreLocationMap({
  locale,
  coordinates,
  name,
}: StoreLocationMapProps) {
  const mapRef = React.useRef<HTMLDivElement | null>(null)
  const mapInstanceRef = React.useRef<any>(null)
  const markerRef = React.useRef<any>(null)
  const [mapError, setMapError] = React.useState<string | null>(null)

  React.useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
    if (!apiKey) {
      setMapError('NEXT_PUBLIC_GOOGLE_MAPS_API_KEY가 설정되지 않았습니다.')
      return
    }

    const lat = coordinates?.lat
    const lng = coordinates?.lng
    if (!mapRef.current || lat == null || lng == null) {
      setMapError(null)
      return
    }

    let cancelled = false

    const initMap = async () => {
      try {
        await loadGoogleMapsApi(apiKey, locale)
        if (cancelled || !mapRef.current || !window.google?.maps) return

        const googleMaps = window.google.maps
        const position = { lat, lng }
        const minZoom = 15
        const bounds = createViewportBounds(lat, lng, googleMaps)

        if (!mapInstanceRef.current) {
          mapInstanceRef.current = new googleMaps.Map(mapRef.current, {
            center: position,
            zoom: Math.max(GOOGLE_MAPS_DEFAULT_ZOOM, minZoom),
            minZoom,
            restriction: {
              latLngBounds: bounds,
              strictBounds: true,
            },
            styles: GOOGLE_MAPS_LIGHT_DETAIL_STYLES,
            disableDefaultUI: true,
            zoomControl: true,
            draggable: true,
            scrollwheel: true,
            clickableIcons: false,
            gestureHandling: 'cooperative',
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
            rotateControl: false,
            scaleControl: false,
            keyboardShortcuts: false,
          })
        } else {
          mapInstanceRef.current.setOptions({
            minZoom,
            restriction: {
              latLngBounds: bounds,
              strictBounds: true,
            },
            styles: GOOGLE_MAPS_LIGHT_DETAIL_STYLES,
            disableDefaultUI: true,
            zoomControl: true,
            draggable: true,
            scrollwheel: true,
            clickableIcons: false,
            gestureHandling: 'cooperative',
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
            rotateControl: false,
            scaleControl: false,
            keyboardShortcuts: false,
          })
          mapInstanceRef.current.setCenter(position)
          mapInstanceRef.current.setZoom(
            Math.max(
              mapInstanceRef.current.getZoom?.() ?? GOOGLE_MAPS_DEFAULT_ZOOM,
              minZoom,
            ),
          )
        }

        if (markerRef.current) {
          markerRef.current.setMap(null)
        }

        markerRef.current = new googleMaps.Marker({
          map: mapInstanceRef.current,
          position,
          title: name,
        })

        setMapError(null)
      } catch {
        if (!cancelled) {
          setMapError('지도를 불러오지 못했습니다.')
        }
      }
    }

    void initMap()

    return () => {
      cancelled = true
    }
  }, [coordinates?.lat, coordinates?.lng, locale, name])

  if (coordinates?.lat == null || coordinates?.lng == null) {
    return (
      <div className="relative aspect-[16/7] w-full overflow-hidden rounded-2xl border border-border bg-background/25">
        <div className="absolute inset-0 bg-[radial-gradient(900px_280px_at_35%_0%,rgba(224,77,58,0.22),transparent_60%),linear-gradient(to_bottom,rgba(255,255,255,0.06),rgba(0,0,0,0.18))]" />
        <div className="absolute inset-0 p-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur-sm">
            <Landmark className="h-3.5 w-3.5 text-primary" />
            지도 좌표 정보 없음
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-background/25">
      <div className="relative aspect-[16/7] w-full">
        <div ref={mapRef} className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-0" />
        <div className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-border bg-card/75 px-2.5 py-1 text-xs text-muted-foreground backdrop-blur-sm">
          <Landmark className="h-3.5 w-3.5 text-primary" />
          지도를 드래그해 확인할 수 있습니다
        </div>
        {mapError ? (
          <div className="absolute inset-x-3 bottom-3 rounded-xl border border-border bg-background/85 px-3 py-2 text-xs text-muted-foreground backdrop-blur-sm">
            {mapError}
          </div>
        ) : null}
      </div>
    </div>
  )
}
