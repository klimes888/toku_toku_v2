import { ExtendCollectType } from '@/collections/shared'

import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

// 향후 사용할 예정
export const UserBehaviorEvents: ExtendCollectType = {
  slug: 'user_behavior_events',
  labels: COLLECTION_LABELS.user_behavior_events,
  admin: {
    useAsTitle: 'event_type',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: ['profile', 'event_type', 'store', 'createdAt'],
  },
  fields: [
    {
      name: 'profile',
      type: 'relationship',
      relationTo: 'profiles',
      required: true,
      index: true,
    },
    {
      name: 'event_type',
      type: 'select',
      required: true,
      index: true,
      options: [
        { label: 'Store View', value: 'store_view' },
        { label: 'Store Like', value: 'store_like' },
        { label: 'Store Unlike', value: 'store_unlike' },
        { label: 'Review Create', value: 'review_create' },
        { label: 'Review Like', value: 'review_like' },
        { label: 'Review Unlike', value: 'review_unlike' },
        { label: 'Menu View', value: 'menu_view' },
        { label: 'Photo View', value: 'photo_view' },
        { label: 'Map Open', value: 'map_open' },
        { label: 'External Link Click', value: 'external_link_click' },
        { label: 'Search', value: 'search' },
        { label: 'Filter Apply', value: 'filter_apply' },
      ],
    },
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      index: true,
    },
    {
      name: 'review',
      type: 'relationship',
      relationTo: 'reviews',
      index: true,
    },
    {
      name: 'menu',
      type: 'relationship',
      relationTo: 'menus',
      index: true,
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
      admin: {
        description: `
        // store_view
        {
          duration_seconds: 38,
          source: 'map',
          tab: 'details'
        }

        // review_create
        {
          ratings: {
            drink: 4,
            mood: 5,
            food: 4,
            value: 3,
            overall: 4
          },
          average_spend: 3500
        }

        // review_like
        {
          review_overall: 5
        }

        // search
        {
          query: '하이볼 조용한 분위기',
          locale: 'ko'
        }

        // filter_apply
        {
          filters: {
            drink: ['highball'],
            mood: ['quiet'],
            purpose: ['alone']
          }
        }`,
      },
    },
    {
      name: 'weight',
      type: 'number',
      min: -10,
      max: 10,
      defaultValue: 1,
      admin: {
        description: '추천 계산에 사용할 행동 가중치. unlike 등은 음수 가능.',
      },
    },
    {
      name: 'occurred_at',
      type: 'date',
      required: true,
      admin: {
        description: '실제 행동 발생 시각. createdAt과 다를 수 있음.',
      },
    },
  ],
  indexes: [
    {
      fields: ['profile', 'event_type', 'occurred_at'],
    },
    {
      fields: ['profile', 'store', 'occurred_at'],
    },
  ],
}
