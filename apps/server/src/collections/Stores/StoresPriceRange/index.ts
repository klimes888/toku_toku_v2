import { createTenantCollection } from '@/collections/shared'

export const StorePriceRange = createTenantCollection({
  slug: 'store_price_range',
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  fields: [
    {
      name: 'price_level',
      type: 'number',
      required: true,
    },
    {
      name: 'vote',
      type: 'number',
      defaultValue: 0
    },
    {
      name: 'store',
      label: {
        en: 'Store',
        ko: '매장',
      },
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    }

  ]

})
