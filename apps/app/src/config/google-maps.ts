declare global {
  interface Window {
    google?: {
      maps?: {
        Map: new (
          element: HTMLElement,
          options: Record<string, unknown>,
        ) => unknown
        Marker: new (options: Record<string, unknown>) => {
          setMap: (map: unknown | null) => void
          addListener: (
            eventName: string,
            handler: () => void,
          ) => unknown
        }
        InfoWindow: new (options?: Record<string, unknown>) => {
          setContent: (content: string | Node) => void
          open: (options: Record<string, unknown>) => void
          close: () => void
        }
        LatLngBounds: new () => {
          extend: (latLng: { lat: number; lng: number }) => void
        }
        Size: new (width: number, height: number) => unknown
        Point: new (x: number, y: number) => unknown
      }
    }
  }
}

export const GOOGLE_MAPS_SCRIPT_OPTIONS = {
  region: 'JP',
} as const

export const FUKUOKA_CENTER = {
  lat: 33.5902,
  lng: 130.4017,
} as const

export const GOOGLE_MAPS_DEFAULT_ZOOM = 13

export const GOOGLE_MAPS_DARK_STYLES: Array<Record<string, unknown>> = [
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
]

export const GOOGLE_MAPS_LIGHT_DETAIL_STYLES: Array<Record<string, unknown>> = [
  { elementType: 'geometry', stylers: [{ color: '#f4efe8' }] },
  {
    elementType: 'labels.text.fill',
    stylers: [{ color: '#4a4036' }],
  },
  {
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#f9f5ef' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#ffffff' }],
  },
  {
    featureType: 'road.arterial',
    elementType: 'geometry',
    stylers: [{ color: '#f5ebe1' }],
  },
  {
    featureType: 'road.local',
    elementType: 'geometry',
    stylers: [{ color: '#faf6f1' }],
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#6d5f53' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'on' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#7c6d5c' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#f9f5ef' }],
  },
  {
    featureType: 'transit',
    elementType: 'labels.icon',
    stylers: [{ visibility: 'on' }],
  },
  {
    featureType: 'transit',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#6d5f53' }],
  },
  {
    featureType: 'transit',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#f9f5ef' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#d9e8f3' }],
  },
  {
    featureType: 'landscape',
    elementType: 'geometry',
    stylers: [{ color: '#f4efe8' }],
  },
]

let googleMapsPromise: Promise<void> | null = null
let loadedLanguage: string | null = null

function removeGoogleMapsScriptTags() {
  const scripts = document.querySelectorAll(
    'script[src*="maps.googleapis.com/maps/api/js"]',
  )
  scripts.forEach((script) => script.remove())
}

export function loadGoogleMapsApi(
  apiKey: string,
  language: string,
): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.google?.maps && loadedLanguage === language)
    return Promise.resolve()

  if (window.google?.maps && loadedLanguage !== language) {
    removeGoogleMapsScriptTags()
    googleMapsPromise = null
    loadedLanguage = null
    delete window.google
  }

  if (googleMapsPromise) return googleMapsPromise

  googleMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&language=${language}&region=${GOOGLE_MAPS_SCRIPT_OPTIONS.region}`
    script.async = true
    script.defer = true
    script.onload = () => {
      loadedLanguage = language
      resolve()
    }
    script.onerror = () => {
      googleMapsPromise = null
      loadedLanguage = null
      reject(new Error('Google Maps JavaScript API 로딩 실패'))
    }
    document.head.appendChild(script)
  })

  return googleMapsPromise
}
