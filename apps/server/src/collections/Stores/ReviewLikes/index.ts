import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const ReviewLikes: ExtendCollectType = {
  slug: 'review-likes',
  labels: COLLECTION_LABELS.review_likes,
  admin: {
    useAsTitle: 'id',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: ['reviews', 'profile', 'createdAt'],
  },
  access: {
    read: ({ req }) => Boolean(req?.user),
    create: ({ req }) => Boolean(req?.user),
    update: () => false,
    delete: ({ req }) => Boolean(req?.user),
  },
  fields: [
    {
      name: 'reviews',
      type: 'relationship',
      relationTo: 'reviews',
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
      fields: ['reviews', 'profile'],
      unique: true,
    },
  ],
  timestamps: true,
}
