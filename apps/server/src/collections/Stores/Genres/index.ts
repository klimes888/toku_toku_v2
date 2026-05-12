import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const Genres: ExtendCollectType = {
  slug: 'genres',
  labels: COLLECTION_LABELS.genres,
  admin: {
    useAsTitle: 'slug',
    group: ADMIN_GROUPS.TAXONOMY,
  },
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  fields: [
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
      name: 'descript',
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
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
    },
  ],
}
