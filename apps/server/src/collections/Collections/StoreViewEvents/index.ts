import { ExtendCollectType } from '@/collections/shared'

import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreViewEvents: ExtendCollectType = {
  slug: 'store_view_events',
  labels: COLLECTION_LABELS.store_view_events,
  admin: {
    useAsTitle: 'visit_id',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'visit_id',
      'profile',
      'session_id',
      'store',
      'visit_started_at',
      'last_active_at',
      'dwell_seconds',
      'updatedAt',
    ],
  },
  fields: [
    {
      name: 'visit_id',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        description: '세션 단위 방문 식별자. 예: "visit_01JABC..."',
      },
    },
    {
      name: 'profile',
      type: 'relationship',
      relationTo: 'profiles',
      index: true,
    },
    {
      name: 'session_id',
      type: 'text',
      required: true,
      index: true,
      admin: {
        description: '익명/로그인 세션 식별자. 예: "session_abc123"',
      },
    },
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
      index: true,
    },
    {
      name: 'visit_started_at',
      type: 'date',
      required: true,
      index: true,
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'yyyy年MM月dd日 HH:mm',
        },
        description: '방문이 시작된 시각. 예: "2026-06-16T11:19:29.000Z"',
      },
    },
    {
      name: 'last_active_at',
      type: 'date',
      admin: {
        date: {
          pickerAppearance: 'dayAndTime',
          displayFormat: 'yyyy年MM月dd日 HH:mm',
        },
        description: '마지막 활동 시각. 예: "2026-06-16T11:19:43.000Z"',
      },
      required: true,
      index: true,
    },
    {
      name: 'dwell_seconds',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '누적 체류 시간(초). 예: 27',
      },
    },
    {
      name: 'flush_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '프론트 flush 누적 횟수. 예: 9',
      },
    },
    {
      name: 'is_used_calc',
      type: 'checkbox',
      required: true,
      defaultValue: false,
      admin: {
        description: 'feature-user 계산에 이미 반영된 이벤트인지 여부',
      },
    },
    {
      name: 'last_visibility_state',
      type: 'select',
      options: [
        { label: 'visible', value: 'visible' },
        { label: 'hidden', value: 'hidden' },
        { label: 'blurred', value: 'blurred' },
      ],
      admin: {
        description: '마지막으로 관찰된 페이지 가시성 상태. 예: "visible"',
      },
    },
    {
      name: 'tab_interactions',
      type: 'json',
      defaultValue: {
        details: [],
        menu: [],
        review: [],
        photo: [],
        map: [],
      },
      admin: {
        description:
          '탭별 클릭 시각 배열. 예: { details: ["2026-06-16T11:19:29.000Z"], menu: [] }',
      },
    },
    {
      name: 'content_interactions',
      type: 'json',
      defaultValue: {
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
      admin: {
        description:
          '콘텐츠 및 CTA 행동의 시각/메타 배열. 예: { review_like: [{ review_id: "19", occurred_at: "2026-06-16T11:19:43.000Z" }], menu_detail_view: [{ title: "onigiri", category: "food/japanese/boiled-hotpot", occurred_at: "2026-06-16T11:19:29.000Z" }] }',
      },
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
      admin: {
        description:
          '추가 분석용 원시 메타데이터. 예: { source: "details", referrer: "map" }',
      },
    },
  ],
  indexes: [
    {
      fields: ['visit_id'],
      unique: true,
    },
    {
      fields: ['session_id', 'store', 'visit_started_at'],
    },
    {
      fields: ['profile', 'store', 'visit_started_at'],
    },
    {
      fields: ['store', 'last_active_at'],
    },
    {
      fields: ['profile', 'is_used_calc', 'last_active_at'],
    },
  ],
}
