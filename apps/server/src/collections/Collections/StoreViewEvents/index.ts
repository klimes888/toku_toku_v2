import { ExtendCollectType } from '@/collections/shared'

import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreViewEvents: ExtendCollectType = {
  slug: 'store_view_events',
  labels: COLLECTION_LABELS.store_view_events,
  admin: {
    useAsTitle: 'id',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'profile',
      'session_id',
      'store',
      'event_type',
      'occurred_at',
      'updatedAt',
    ],
  },
  fields: [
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
        description: '익명/로그인 세션 식별자',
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
      name: 'event_type',
      type: 'select',
      required: true,
      index: true,
      options: [
        { label: 'Store Open', value: 'store_open' },
        { label: 'Detail Open', value: 'detail_open' },
        { label: 'Menu Open', value: 'menu_open' },
        { label: 'Review Open', value: 'review_open' },
        { label: 'Photo Open', value: 'photo_open' },
        { label: 'Map Open', value: 'map_open' },
        { label: 'External Link Open', value: 'external_link_open' },
        { label: 'Call Tap', value: 'call_tap' },
        { label: 'Review Write Open', value: 'review_write_open' },
      ],
    },
    {
      name: 'tab',
      type: 'select',
      options: [
        { label: 'details', value: 'details' },
        { label: 'menu', value: 'menu' },
        { label: 'review', value: 'review' },
        { label: 'photo', value: 'photo' },
        { label: 'map', value: 'map' },
      ],
      admin: {
        description: '이벤트가 발생한 화면 탭',
      },
    },
    {
      name: 'dwell_seconds',
      type: 'number',
      min: 0,
      defaultValue: 0,
      admin: {
        description: '이벤트 시점의 체류 시간',
      },
    },
    {
      name: 'is_anonymous',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: '비로그인 상태에서 발생한 이벤트인지 여부',
      },
    },
    {
      name: 'occurred_at',
      type: 'date',
      required: true,
      index: true,
      admin: {
        description: '실제 행동 발생 시각',
      },
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
      admin: {
        description: '추가 분석용 원시 메타데이터',
      },
    },
  ],
  indexes: [
    {
      fields: ['session_id', 'store', 'occurred_at'],
    },
    {
      fields: ['profile', 'store', 'occurred_at'],
    },
    {
      fields: ['store', 'event_type', 'occurred_at'],
    },
    {
      fields: ['store', 'occurred_at'],
    },
  ],
}
