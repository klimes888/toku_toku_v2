import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const Tags: ExtendCollectType = {
  slug: 'tags',
  labels: COLLECTION_LABELS.tags,
  admin: {
    useAsTitle: 'slug',
    group: ADMIN_GROUPS.TAXONOMY,
  },
  access: {
    read: () => true,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  fields: [
    {
      name: 'present_title',
      type: 'text',
      required: true,
    },
    {
      name: 'title',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'stores',
      type: 'join',
      collection: 'stores',
      on: 'genres',
    },
  ],
}
