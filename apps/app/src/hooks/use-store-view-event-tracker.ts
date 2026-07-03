'use client'

import * as React from 'react'

export type StoreViewTrackerTab = 'details' | 'menu' | 'review' | 'photo' | 'map'

export type StoreViewTrackerContentType =
  | 'call_tap'
  | 'external_link_open'
  | 'review_write_open'
  | 'store_open'
  | 'review_like'
  | 'review_open'
  | 'menu_detail_view'
  | 'menu_like'
  | 'photo_open'
  | 'map_open'

type VisibilityState = 'visible' | 'hidden' | 'blurred'

type TimestampedPayload = {
  occurred_at: string
} & Record<string, unknown>

type StoreViewSnapshot = {
  content_interactions: Record<StoreViewTrackerContentType, TimestampedPayload[]>
  dwell_seconds: number
  flush_count: number
  last_active_at: string
  last_visibility_state: VisibilityState
  metadata: Record<string, unknown>
  session_id: string
  tab_interactions: Record<StoreViewTrackerTab, string[]>
  visit_id: string
  visit_started_at: string
}

type StoreViewEventRequestInput = {
  content_interactions: Record<string, unknown>
  dwell_seconds: number
  flush_count: number
  last_active_at: string
  last_visibility_state: 'visible' | 'hidden' | 'blurred'
  metadata: Record<string, unknown>
  session_id: string
  storeId: string
  tab_interactions: Record<string, unknown>
  visit_id: string
  visit_started_at: string
}

const SESSION_STORAGE_KEY = 'store-view-session-id'
const DEFAULT_FLUSH_INTERVAL_MS = 3000
const DEFAULT_MAX_DWELL_SECONDS = 15 * 60
const MAX_TIMESTAMPS_PER_BUCKET = 60

function nowIso() {
  return new Date().toISOString()
}

function createVisitId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `visit_${Date.now()}`
}

async function recordStoreViewEventRequest(
  input: StoreViewEventRequestInput,
  options?: { keepalive?: boolean },
) {
  const base = process.env.NEXT_PUBLIC_SERVER_URL?.trim().replace(/\/$/, '')
  if (!base) {
    throw new Error('NEXT_PUBLIC_SERVER_URL is not set')
  }

  const response = await fetch(
    `${base}/api/stores/public/${encodeURIComponent(input.storeId)}/view-events`,
    {
      body: JSON.stringify({
        content_interactions: input.content_interactions,
        dwell_seconds: input.dwell_seconds,
        flush_count: input.flush_count,
        last_active_at: input.last_active_at,
        last_visibility_state: input.last_visibility_state,
        metadata: input.metadata,
        session_id: input.session_id,
        tab_interactions: input.tab_interactions,
        visit_id: input.visit_id,
        visit_started_at: input.visit_started_at,
      }),
      cache: 'no-store',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      keepalive: options?.keepalive === true,
      method: 'POST',
    },
  )

  if (!response.ok) {
    throw new Error('매장 조회 이벤트 저장에 실패했습니다.')
  }

  return response
}

function getSessionId() {
  if (typeof window === 'undefined') return 'server-session'
  const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
  if (existing) return existing
  const next = createVisitId()
  window.sessionStorage.setItem(SESSION_STORAGE_KEY, next)
  return next
}

function pushBounded<T>(list: T[], value: T) {
  const next = [...list, value]
  return next.length > MAX_TIMESTAMPS_PER_BUCKET
    ? next.slice(next.length - MAX_TIMESTAMPS_PER_BUCKET)
    : next
}

function createEmptySnapshot(input: {
  initialMetadata?: Record<string, unknown>
  sessionId: string
  visitId: string
}): StoreViewSnapshot {
  const startedAt = nowIso()
  return {
    visit_id: input.visitId,
    session_id: input.sessionId,
    visit_started_at: startedAt,
    last_active_at: startedAt,
    dwell_seconds: 0,
    flush_count: 0,
    last_visibility_state: 'visible',
    tab_interactions: {
      details: [],
      menu: [],
      review: [],
      photo: [],
      map: [],
    },
    content_interactions: {
      call_tap: [],
      external_link_open: [],
      review_write_open: [],
      store_open: [],
      review_like: [],
      review_open: [],
      menu_detail_view: [],
      menu_like: [],
      photo_open: [],
      map_open: [],
    },
    metadata: input.initialMetadata ?? {},
  }
}

export function useStoreViewEventTracker(input: {
  storeId: string
  enabled?: boolean
  flushIntervalMs?: number
  initialMetadata?: Record<string, unknown>
  maxDwellSeconds?: number
}) {
  const enabled = input.enabled ?? true
  const flushIntervalMs = input.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS
  const maxDwellSeconds = input.maxDwellSeconds ?? DEFAULT_MAX_DWELL_SECONDS

  const snapshotRef = React.useRef<StoreViewSnapshot | null>(null)
  const isFlushingRef = React.useRef(false)
  const hasQueuedFlushRef = React.useRef(false)
  const dirtyRef = React.useRef(false)
  const [dwellSeconds, setDwellSeconds] = React.useState(0)
  const [pageActive, setPageActive] = React.useState(
    typeof document === 'undefined'
      ? false
      : document.visibilityState === 'visible' && document.hasFocus(),
  )

  if (snapshotRef.current == null) {
    snapshotRef.current = createEmptySnapshot({
      initialMetadata: input.initialMetadata,
      sessionId: getSessionId(),
      visitId: createVisitId(),
    })
  }

  const flushNow = React.useCallback(
    async (options?: { keepalive?: boolean }) => {
      if (!enabled) return
      if (!dirtyRef.current && !options?.keepalive) return
      if (isFlushingRef.current) {
        hasQueuedFlushRef.current = true
        return
      }

      if (!snapshotRef.current) return

      isFlushingRef.current = true
      const payload = snapshotRef.current

      try {
        const result = await recordStoreViewEventRequest({
          ...payload,
          storeId: input.storeId,
        }, options)

        if (result) {
          dirtyRef.current = false
        }
      } catch {
        hasQueuedFlushRef.current = true
      } finally {
        isFlushingRef.current = false
        if (hasQueuedFlushRef.current) {
          hasQueuedFlushRef.current = false
          void flushNow()
        }
      }
    },
    [enabled, input.storeId],
  )

  const patchMetadata = React.useCallback((patch: Record<string, unknown>) => {
    const snapshot = snapshotRef.current
    if (!snapshot) return
    snapshot.metadata = {
      ...snapshot.metadata,
      ...patch,
    }
    dirtyRef.current = true
  }, [])

  const recordTabInteraction = React.useCallback((tab: StoreViewTrackerTab) => {
    const snapshot = snapshotRef.current
    if (!snapshot) return
    const occurredAt = nowIso()
    snapshot.last_active_at = occurredAt
    snapshot.tab_interactions[tab] = pushBounded(
      snapshot.tab_interactions[tab],
      occurredAt,
    )
    dirtyRef.current = true
  }, [])

  const recordContentInteraction = React.useCallback(
    (
      type: StoreViewTrackerContentType,
      payload?: Record<string, unknown>,
    ) => {
      const snapshot = snapshotRef.current
      if (!snapshot) return
      const entry: TimestampedPayload = {
        occurred_at: nowIso(),
        ...(payload ?? {}),
      }
      snapshot.last_active_at = entry.occurred_at
      snapshot.content_interactions[type] = pushBounded(
        snapshot.content_interactions[type],
        entry,
      )
      dirtyRef.current = true
    },
    [],
  )

  React.useEffect(() => {
    recordContentInteraction('store_open')
  }, [recordContentInteraction])

  React.useEffect(() => {
    if (!enabled || !pageActive) return
    const snapshot = snapshotRef.current
    if (!snapshot) return
    if (snapshot.dwell_seconds >= maxDwellSeconds) return

    const id = window.setInterval(() => {
      const current = snapshotRef.current
      if (!current) return
      if (current.dwell_seconds >= maxDwellSeconds) return

      current.dwell_seconds = Math.min(
        maxDwellSeconds,
        current.dwell_seconds + Math.floor(flushIntervalMs / 1000),
      )
      current.flush_count += 1
      current.last_active_at = nowIso()
      current.last_visibility_state = 'visible'
      dirtyRef.current = true
      setDwellSeconds(current.dwell_seconds)
      void flushNow()
    }, flushIntervalMs)

    return () => window.clearInterval(id)
  }, [enabled, flushIntervalMs, flushNow, maxDwellSeconds, pageActive])

  React.useEffect(() => {
    if (!enabled) return

    const updateVisibility = () => {
      const snapshot = snapshotRef.current
      if (!snapshot) return
      if (document.visibilityState === 'hidden') {
        snapshot.last_visibility_state = 'hidden'
        dirtyRef.current = true
        setPageActive(false)
        void flushNow({ keepalive: true })
        return
      }
      snapshot.last_visibility_state = document.hasFocus()
        ? 'visible'
        : 'blurred'
      dirtyRef.current = true
      setPageActive(document.visibilityState === 'visible' && document.hasFocus())
    }

    const onFocus = () => {
      const snapshot = snapshotRef.current
      if (!snapshot) return
      snapshot.last_visibility_state = 'visible'
      dirtyRef.current = true
      setPageActive(true)
    }

    const onBlur = () => {
      const snapshot = snapshotRef.current
      if (!snapshot) return
      snapshot.last_visibility_state = 'blurred'
      dirtyRef.current = true
      setPageActive(false)
      void flushNow({ keepalive: true })
    }

    const onPageHide = () => {
      const snapshot = snapshotRef.current
      if (!snapshot) return
      snapshot.last_visibility_state = 'hidden'
      dirtyRef.current = true
      void flushNow({ keepalive: true })
    }

    document.addEventListener('visibilitychange', updateVisibility)
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('beforeunload', onPageHide)

    return () => {
      document.removeEventListener('visibilitychange', updateVisibility)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('beforeunload', onPageHide)
      void flushNow({ keepalive: true })
    }
  }, [enabled, flushNow])

  return {
    dwellSeconds,
    flushNow,
    patchMetadata,
    recordContentInteraction,
    recordTabInteraction,
    sessionId: snapshotRef.current.session_id,
    visitId: snapshotRef.current.visit_id,
  }
}
