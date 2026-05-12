import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const LocationCategories: ExtendCollectType = {
  slug: 'location-categories',
  labels: COLLECTION_LABELS['location-categories'],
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
      name: 'full_path',
      type: 'text',
      unique: true,
    },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'location-categories',
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'is_active',
      type: 'checkbox',
    },
    {
      name: 'icon',
      type: 'text',
    },
  ],
}
