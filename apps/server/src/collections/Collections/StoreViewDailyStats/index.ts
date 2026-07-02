import { ExtendCollectType } from '@/collections/shared'

import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreViewDailyStats: ExtendCollectType = {
  slug: 'store_view_daily_stats',
  labels: COLLECTION_LABELS.store_view_daily_stats,
  admin: {
    useAsTitle: 'store',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'store',
      'stat_date',
      'view_count',
      'unique_view_count',
      'engagement_count',
      'updatedAt',
    ],
  },
  access: {
    read: ({ req }) => Boolean(req?.user),
    create: ({ req }) => Boolean(req?.user),
    update: ({ req }) => Boolean(req?.user),
    delete: ({ req }) => Boolean(req?.user),
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
      index: true,
    },
    {
      name: 'stat_date',
      type: 'date',
      required: true,
      index: true,
      admin: {
        description: '집계 기준 일자',
      },
    },
    {
      name: 'view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '해당 일자의 전체 조회 수',
      },
    },
    {
      name: 'unique_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '해당 일자의 고유 세션/프로필 기준 조회 수',
      },
    },
    {
      name: 'engagement_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '메뉴, 리뷰, 사진, 지도 등 상세 탭 상호작용 수',
      },
    },
    {
      name: 'detail_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'menu_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'review_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'photo_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'map_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'avg_dwell_seconds',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '해당 일자의 평균 체류 시간(초)',
      },
    },
    {
      name: 'last_viewed_at',
      type: 'date',
      index: true,
      admin: {
        description: '가장 마지막으로 조회된 시각',
      },
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
      admin: {
        description: '후속 확장을 위한 추가 통계 정보',
      },
    },
  ],
  indexes: [
    {
      fields: ['store', 'stat_date'],
      unique: true,
    },
    {
      fields: ['store', 'updatedAt'],
    },
    {
      fields: ['stat_date', 'view_count'],
    },
  ],
  timestamps: true,
}
