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
      'avg_dwell_seconds',
      'is_reflected_in_totals',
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
        description: '집계 기준 일자. 예: "2026-06-16T00:00:00.000Z"',
      },
    },
    {
      name: 'view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '해당 일자의 전체 조회 수. 예: 154',
      },
    },
    {
      name: 'unique_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '해당 일자의 고유 세션/프로필 기준 조회 수. 예: 83',
      },
    },
    {
      name: 'engagement_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '메뉴, 리뷰, 사진, 지도 등 상세 탭 상호작용 수. 예: 42',
      },
    },
    {
      name: 'call_tap_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '전화 버튼 탭 수. 예: 3',
      },
    },
    {
      name: 'external_link_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '외부 링크 열기 수. 예: 5',
      },
    },
    {
      name: 'review_write_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '리뷰 작성 화면 진입 수. 예: 2',
      },
    },
    {
      name: 'detail_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '상세 탭 클릭 수. 예: 18',
      },
    },
    {
      name: 'menu_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '메뉴 탭 클릭 수. 예: 11',
      },
    },
    {
      name: 'review_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '리뷰 탭 클릭 수. 예: 6',
      },
    },
    {
      name: 'photo_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '사진 탭 클릭 수. 예: 4',
      },
    },
    {
      name: 'map_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '지도 탭 클릭 수. 예: 3',
      },
    },
    {
      name: 'review_content_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '리뷰 상세/콘텐츠 열기 수. 예: 8',
      },
    },
    {
      name: 'review_like_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '리뷰 좋아요 수. 예: 4',
      },
    },
    {
      name: 'menu_detail_view_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '메뉴 상세 보기 수. 예: 21',
      },
    },
    {
      name: 'menu_like_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '메뉴 좋아요 수. 예: 6',
      },
    },
    {
      name: 'photo_content_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '사진 상세/뷰어 열기 수. 예: 9',
      },
    },
    {
      name: 'map_content_open_count',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '지도 상세/외부 지도 진입 수. 예: 5',
      },
    },
    {
      name: 'avg_dwell_seconds',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '해당 일자의 평균 체류 시간(초). 예: 27.4',
      },
    },
    {
      name: 'max_dwell_seconds',
      type: 'number',
      required: true,
      min: 0,
      defaultValue: 0,
      admin: {
        description: '해당 일자의 최대 체류 시간(초). 예: 142',
      },
    },
    {
      name: 'last_viewed_at',
      type: 'date',
      index: true,
      admin: {
        description: '가장 마지막으로 조회된 시각. 예: "2026-06-16T11:19:43.000Z"',
      },
    },
    {
      name: 'unique_key_strategy',
      type: 'select',
      required: true,
      defaultValue: 'profile_or_session',
      options: [
        { label: 'profile_or_session', value: 'profile_or_session' },
        { label: 'session_only', value: 'session_only' },
        { label: 'profile_only', value: 'profile_only' },
        { label: 'visit_id', value: 'visit_id' },
      ],
      admin: {
        description:
          '고유 조회 수 계산 기준. 예: 로그인 사용자는 profile, 익명은 session_id를 쓰는 경우 profile_or_session',
      },
    },
    {
      name: 'stat_bucket_timezone',
      type: 'text',
      required: true,
      defaultValue: 'Asia/Tokyo',
      admin: {
        description: '일별 버킷을 나눈 타임존. 예: "Asia/Tokyo"',
      },
    },
    {
      name: 'stat_bucket_basis',
      type: 'select',
      required: true,
      defaultValue: 'last_active_at',
      options: [
        { label: 'visit_started_at', value: 'visit_started_at' },
        { label: 'last_active_at', value: 'last_active_at' },
      ],
      admin: {
        description: '일별 버킷 기준 시각. 예: "last_active_at"',
      },
    },
    {
      name: 'metadata',
      type: 'json',
      defaultValue: {},
      admin: {
        description: '후속 확장을 위한 추가 통계 정보. 예: { source_count: 12, notes: "recomputed" }',
      },
    },
    {
      name: 'is_reflected_in_totals',
      type: 'checkbox',
      required: true,
      defaultValue: false,
      admin: {
        description: '이 일별 집계가 누적 총합에 반영되었는지 여부. 예: false',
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
    {
      fields: ['stat_date', 'unique_view_count'],
    },
    {
      fields: ['stat_date', 'engagement_count'],
    },
  ],
  timestamps: true,
}
