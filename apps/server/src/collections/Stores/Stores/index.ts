import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
// import { calculateAverageHook } from './hooks/calculateAverage'

// import { calculateAvgPriceFromRangesHook } from './hooks/calculatePrice'
import { buildSearchIndexHook } from './hooks/buildSearchIndex'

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
      name: 'total_rating',
      type: 'number',
    },
    {
      name: 'sns',
      type: 'json',
      defaultValue: {
        instagram: '',
      },
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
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
      type: 'relationship',
      relationTo: 'store_opening_hours',
      hasMany: true,
    },
    {
      name: 'store_special_hours',
      type: 'relationship',
      relationTo: 'store_special_hours',
      hasMany: true,
    },
    {
      name: 'store_price_range',
      type: 'relationship',
      relationTo: 'store_price_range',
      hasMany: true,
    },
    {
      name: 'ratings',
      type: 'relationship',
      relationTo: 'ratings',
      hasMany: true,
    },
    {
      name: 'menu-groups',
      type: 'relationship',
      relationTo: 'menu-groups',
      hasMany: true,
    },
    {
      name: 'menus',
      type: 'relationship',
      relationTo: 'menus',
      hasMany: true,
    },
    {
      name: 'seats',
      type: 'relationship',
      relationTo: 'seats',
      hasMany: true,
    },
    {
      name: 'popular-times',
      type: 'relationship',
      relationTo: 'popular-times',
      hasMany: true,
    },
  ],
}

// id
// name_json
// description_json
// summary_json

// address_json
// lat
// lng

// google_place_id
// tabelog_store_id

// phone
// website_json
