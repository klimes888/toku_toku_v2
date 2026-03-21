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
      unique: true,
    },
    {
      name: 'descript',
      type: 'text',
    },
    {
      name: 'value',
      type: 'text',
      required: true,
      unique: true,
      index: true
    },
    {
      name: 'stores',
      type: 'relationship',
      relationTo: 'stores',
    }
  ],
}


// type: card
// value: VISA

// type: emoney
// value: Suica