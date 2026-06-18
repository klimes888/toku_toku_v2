import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { updateStoreReviewSnapshotOnChange } from './hooks/updateStoreReviewSnapshot'

export const Reviews: ExtendCollectType = {
  slug: 'reviews',
  labels: COLLECTION_LABELS.reviews,
  admin: {
    useAsTitle: 'profiles',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: ['profiles', 'rating', 'store'],
  },
  hooks: {
    afterChange: [updateStoreReviewSnapshotOnChange],
  },
  fields: [
    {
      name: 'stores',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'profiles',
      type: 'relationship',
      relationTo: 'profiles',
      required: true,
    },
    {
      name: 'ratings',
      type: 'group',
      fields: [
        { name: 'drink', type: 'number', min: 0, max: 5 },
        { name: 'mood', type: 'number', min: 0, max: 5 },
        { name: 'food', type: 'number', min: 0, max: 5 },
        { name: 'cost', type: 'number', min: 0, max: 5 },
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
        { label: 'Deleted', value: 'deleted' },
      ],
    },
    {
      name: 'reason',
      type: 'select',
      defaultValue: 'none',
      options: [
        { label: 'None', value: 'none' },
        { label: 'By User', value: 'user' },
        { label: 'By Store', value: 'store' },
        { label: 'By System', value: 'system' },
        { label: 'By Report', value: 'report' },
      ],
    },
  ],
}
