import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const Reviews: ExtendCollectType = {
  slug: 'reviews',
  labels: COLLECTION_LABELS.reviews,
  admin: {
    useAsTitle: 'author_name',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: ['author_name', 'rating', 'store'],
  },
  fields: [
    {
      name: 'stores',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'users',
      type: 'relationship',
      relationTo: 'users',
      required: true,
    },
    {
      name: 'ratings',
      type: 'group',
      fields: [
        { name: 'drink', type: 'number', min: 0, max: 5 },
        { name: 'mood', type: 'number', min: 0, max: 5 },
        { name: 'food', type: 'number', min: 0, max: 5 },
        { name: 'value', type: 'number', min: 0, max: 5 },
        { name: 'overall', type: 'number', min: 0, max: 5 },
      ],
    },
    {
      name: 'body',
      type: 'textarea',
      required: true,
    },
    {
      name: 'average_spend',
      type: 'number',
      min: 0,
    },
    {
      name: 'reviewed_at',
      type: 'date',
    },
    {
      name: 'like_count',
      type: 'number',
      defaultValue: 0,
      min: 0,
    },
    {
      name: 'images',
      type: 'relationship',
      relationTo: 'images',
      hasMany: true,
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'published',
      options: [
        { label: 'Published', value: 'published' },
        { label: 'Pending', value: 'pending' },
        { label: 'Hidden', value: 'hidden' },
      ],
    },
  ],
}
