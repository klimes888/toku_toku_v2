import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const Payments: ExtendCollectType = {
  slug: 'payments',
  labels: COLLECTION_LABELS.payments,
  admin: {
    useAsTitle: 'value',
    group: ADMIN_GROUPS.STORES,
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
