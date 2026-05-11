import { ExtendCollectType } from '@/collections/shared'

export const StorePriceRange: ExtendCollectType = {
  slug: 'store_price_range',
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  admin: {
    useAsTitle: 'min_price',
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'price_level',
      type: 'number',
      required: true,
    },
    {
      name: 'min_price',
      type: 'number',
    },
    {
      name: 'max_price',
      type: 'number',
    },
    {
      name: 'vote',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'order',
      type: 'number',
    },
  ],
}
