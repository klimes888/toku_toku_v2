import { ExtendCollectType } from '@/collections/shared'

import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreViewTotals: ExtendCollectType = {
  slug: 'store_view_totals',
  labels: COLLECTION_LABELS.store_view_totals,
  admin: {
    useAsTitle: 'store',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: [
      'store',
      'popularity_score',
      'total_view_count',
      'total_unique_view_count',
      'total_engagement_count',
      'recent_7d_view_count',
      'recent_7d_unique_view_count',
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
      unique: true,
      index: true,
    },
    {
      name: 'last_aggregated_date',
      type: 'date',
      index: true,
      admin: {
        description: '마지막으로 일일 집계를 반영한 날짜',
      },
    },
    {
      name: 'total_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'total_unique_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'total_engagement_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'total_avg_dwell_seconds',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '전체 기간 평균 체류 시간(초)',
      },
    },
    {
      name: 'recent_7d_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'recent_7d_unique_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '최근 7일 고유 조회 수',
      },
    },
    {
      name: 'recent_30d_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'recent_30d_unique_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '최근 30일 고유 조회 수',
      },
    },
    {
      name: 'recent_7d_engagement_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'recent_30d_engagement_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
    },
    {
      name: 'last_viewed_at',
      type: 'date',
      index: true,
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
      admin: {
        description: '누적 집계 부가 정보',
      },
    },
    {
      name: 'recent_7d_avg_dwell_seconds',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '최근 7일 평균 체류 시간(초)',
      },
    },
    {
      name: 'recent_30d_avg_dwell_seconds',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '최근 30일 평균 체류 시간(초)',
      },
    },
    {
      name: 'recent_7d_engagement_rate',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '최근 7일 조회 대비 참여율. 예: 0.42',
      },
    },
    {
      name: 'recent_30d_engagement_rate',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '최근 30일 조회 대비 참여율. 예: 0.31',
      },
    },
    {
      name: 'popularity_score',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      index: true,
      admin: {
        description: '인기 매장 정렬용 종합 점수',
      },
    },
  ],
  indexes: [
    {
      fields: ['store'],
      unique: true,
    },
    {
      fields: ['total_view_count'],
    },
    {
      fields: ['updatedAt'],
    },
    {
      fields: ['recent_7d_view_count'],
    },
    {
      fields: ['recent_7d_unique_view_count'],
    },
    {
      fields: ['popularity_score'],
    },
  ],
  timestamps: true,
}
