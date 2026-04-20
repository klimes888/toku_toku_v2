import { ExtendCollectType } from '@/collections/shared'
import { calculateAverageHook } from './hooks/calculateAverage'

export const Stores: ExtendCollectType = {
  slug: 'stores',
  admin: {
    useAsTitle: 'name',
  },
  access: {
    read: () => true,
    create: () => false,
    update: ({ req }) => Boolean(req?.user),
    delete: () => false,
  },
  hooks: {
    afterChange: [calculateAverageHook]
  },
  fields: [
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
        ko: ''
      }
    },
    {
      name: 'descript',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: ''
      }
    },
    {
      name: 'summary',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: ''
      }
    },
    {
      name: 'address',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: {
          street_address: '',
          address_locality: '',
          address_region: '',
          postal_code: '',
          address_country: '',
        },
        ko: ''
      }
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
    },
    {
      name: 'thumbnail_url',
      type: 'text',
    },
    {
      name: 'opened_date',
      type: 'date',
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
    }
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

// avg_price
// created_at