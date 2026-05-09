import { ExtendCollectType } from '@/collections/shared'

export const LocationCategories: ExtendCollectType = {
  slug: 'location-categories',
  admin: {
    useAsTitle: 'slug',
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
