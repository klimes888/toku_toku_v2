'use server'

import { fetchCMSApi } from '@/lib/fetchApi'

type StoreViewEventActionInput = {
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

type StoreViewEventActionResult =
  | { ok: true; id?: number | string; visit_id: string }
  | { ok: false; error: string }

async function safeReadJSON(response: Response): Promise<any | null> {
  const contentType = response.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) return null
  try {
    return await response.json()
  } catch {
    return null
  }
}

export async function recordStoreViewEventAction(
  input: StoreViewEventActionInput,
): Promise<StoreViewEventActionResult> {
  const storeId = input.storeId.trim()
  if (!storeId) {
    return { ok: false, error: '유효한 매장 ID가 아닙니다.' }
  }

  try {
    const response = await fetchCMSApi(
      `stores/public/${encodeURIComponent(storeId)}/view-events`,
      {
        method: 'POST',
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
      },
    )

    const body = await safeReadJSON(response)
    if (!response.ok) {
      return {
        ok: false,
        error:
          typeof body?.message === 'string'
            ? body.message
            : '매장 조회 이벤트 저장에 실패했습니다.',
      }
    }

    return {
      ok: true,
      id:
        typeof body?.id === 'string' || typeof body?.id === 'number'
          ? body.id
          : undefined,
      visit_id:
        typeof body?.visit_id === 'string' ? body.visit_id : input.visit_id,
    }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : '매장 조회 이벤트 저장에 실패했습니다.',
    }
  }
}
