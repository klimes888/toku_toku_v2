import { ExtendCollectType } from '@/collections/shared'

export const Payments: ExtendCollectType = {
  slug: 'payments',
  admin: {
    useAsTitle: 'value',
  },
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  fields: [
    {
      name: 'type',
      type: 'text',
      required: true,
    },
    {
      name: 'descript',
      type: 'text',
    },
    {
      name: 'value',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
  ],
}

// type: card
// value: VISA

// type: emoney
// value: Suica
