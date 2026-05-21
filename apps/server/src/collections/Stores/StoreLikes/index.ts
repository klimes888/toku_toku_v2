import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreLikes: ExtendCollectType = {
  slug: 'store-likes',
  labels: COLLECTION_LABELS.store_likes,
  admin: {
    useAsTitle: 'id',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: ['review', 'profile', 'createdAt'],
  },
  fields: [
    {
      name: 'stores',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'profile',
      type: 'relationship',
      relationTo: 'profiles',
      required: true,
    },
  ],
  indexes: [
    {
      fields: ['stores', 'profile'],
      unique: true,
    },
  ],
  timestamps: true,
}
