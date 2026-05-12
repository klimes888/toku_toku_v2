import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const Reviews: ExtendCollectType = {
  slug: 'reviews',
  labels: COLLECTION_LABELS.reviews,
  admin: {
    useAsTitle: 'author_name',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: ['author_name', 'rating', 'tenant_id'],
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'author_name',
      type: 'text',
      required: true,
    },
    {
      name: 'rating',
      type: 'number',
      required: true,
      min: 1,
      max: 5,
    },
    {
      name: 'body',
      type: 'textarea',
      required: true,
    },
    {
      name: 'reviewed_at',
      type: 'date',
    },
    {
      name: 'thumbnail',
      type: 'relationship',
      relationTo: 'images',
    },
  ],
}
