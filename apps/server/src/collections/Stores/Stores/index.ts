import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
// import { calculateAverageHook } from './hooks/calculateAverage'

// import { calculateAvgPriceFromRangesHook } from './hooks/calculatePrice'
import { buildSearchIndexHook } from './hooks/buildSearchIndex'
import { storeEndpoints } from './apis'

export const Stores: ExtendCollectType = {
  slug: 'stores',
  labels: COLLECTION_LABELS.stores,
  admin: {
    useAsTitle: 'present_title',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: [
      'present_title',
      'name',
      'tenant_id',
      'createdAt',
      'updatedAt',
    ],
  },
  access: {
    read: () => true,
    create: () => false,
    update: ({ req }) => Boolean(req?.user),
    delete: () => false,
  },
  hooks: {
    beforeChange: [buildSearchIndexHook],
    // afterChange: [calculateAverageHook]
  },
  endpoints: storeEndpoints,
  fields: [
    {
      name: 'present_title',
      type: 'text',
      required: true,
      defaultValue: '',
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'name',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'descript',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'sub_descript',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'search_token',
      type: 'json',
      required: true,
      defaultValue: {
        en: [],
        ja: [],
        ko: [],
      },
    },
    {
      name: 'search_text',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'summary', // ai 용
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'notice', // ai 용 (user-facing cautions)
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'address',
      type: 'json',
      required: true,
      defaultValue: {
        en: {
          street_address: '',
          address_locality: '',
          address_region: '',
          postal_code: '',
          address_country: '',
        },
        ja: {
          street_address: '',
          address_locality: '',
          address_region: '',
          postal_code: '',
          address_country: '',
        },
        ko: {
          street_address: '',
          address_locality: '',
          address_region: '',
          postal_code: '',
          address_country: '',
        },
      },
    },
    {
      name: 'lat',
      type: 'text',
      required: true,
    },
    {
      name: 'is_closed',
      type: 'checkbox',
    },
    {
      name: 'lng',
      type: 'text',
      required: true,
    },
    {
      name: 'price_avg',
      type: 'text',
    },
    {
      name: 'genres',
      label: {
        en: 'Genres',
        ko: '장르',
      },
      type: 'relationship',
      relationTo: 'genres',
      hasMany: true,
    },
    {
      name: 'avg_price',
      type: 'number',
    },
    {
      name: 'google_place_id',
      type: 'text',
      unique: true,
    },
    {
      name: 'tabelog_store_id',
      type: 'text',
      unique: true,
    },
    {
      name: 'thumbnail',
      type: 'relationship',
      relationTo: 'images',
      hasMany: true,
    },
    {
      name: 'thumbnail_preview',
      type: 'ui',
      label: 'Thumbnail Preview',
      admin: {
        components: {
          Field: '@/components/Admin/StoreThumbnailPreview#default',
        },
        position: 'sidebar',
      },
    },
    {
      name: 'telephone',
      type: 'text',
    },
    {
      name: 'opened_date',
      type: 'date',
    },
    {
      name: 'rating_summaries',
      label: 'Rating Summaries',
      type: 'array',
      admin: {
        description: '각 사이트 별 평가 총합',
      },
      fields: [
        {
          name: 'service_type',
          type: 'select',
          required: true,
          options: [
            { label: { en: 'Tabelog', ko: '타베로그' }, value: 'tabelog' },
            { label: { en: 'Google', ko: '구글' }, value: 'google' },
          ],
        },
        {
          name: 'service_url',
          type: 'text',
          required: true,
        },
        {
          name: 'notice',
          type: 'json',
          defaultValue: [{ ko: [], ja: [], en: [] }],
        },
        {
          name: 'review_count',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'rating',
          type: 'number',
          defaultValue: 0,
        },
      ],
    },
    {
      name: 'review_rating_snapshot',
      label: 'Review Rating Snapshot',
      type: 'json',
      admin: {
        description: '리뷰 작성 시 자동 갱신되는 사용자 평점 스냅샷',
      },
    },
    {
      name: 'rating',
      type: 'number',
      min: 0,
      max: 5,
      defaultValue: 0,
      admin: {
        description: '매장 자체 평가 점수',
      },
    },
    {
      name: 'sns',
      type: 'json',
      defaultValue: {
        instagram: '',
      },
    },
    {
      name: 'is_izakaya',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'ai가 판단한 이자카야 여부',
      },
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
    },
    {
      name: 'location_categories',
      label: {
        en: 'Location Categories',
        ko: '지역 카테고리',
      },
      type: 'relationship',
      relationTo: 'location-categories',
      hasMany: true,
    },
    {
      name: 'payments',
      type: 'relationship',
      relationTo: 'payments',
      hasMany: true,
    },
    {
      name: 'store_opening_hours',
      type: 'join',
      collection: 'store_opening_hours',
      on: 'store',
    },
    {
      name: 'store_special_hours',
      type: 'join',
      collection: 'store_special_hours',
      on: 'store',
    },
    {
      name: 'store_price_range',
      type: 'join',
      collection: 'store_price_range',
      on: 'store',
    },
    {
      name: 'ratings',
      type: 'join',
      collection: 'ratings',
      on: 'store',
    },
    {
      name: 'menu-groups',
      type: 'join',
      collection: 'menu-groups',
      on: 'store',
    },
    {
      name: 'menus',
      type: 'join',
      collection: 'menus',
      on: 'store',
    },
    {
      name: 'tags',
      type: 'relationship',
      relationTo: 'tags',
      hasMany: true,
    },
    {
      name: 'seats',
      type: 'join',
      collection: 'seats',
      on: 'store',
    },
    {
      name: 'popular-times',
      type: 'join',
      collection: 'popular-times',
      on: 'store',
    },
    {
      name: 'feature_stores',
      type: 'join',
      collection: 'feature_stores',
      on: 'store',
    },
    {
      name: 'store_mbti_profiles',
      type: 'join',
      collection: 'store_mbti_profiles' as any,
      on: 'store',
    },
  ],
}
