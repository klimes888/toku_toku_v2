import { ExtendCollectType } from '@/collections/shared'

export const Genres: ExtendCollectType = {
  slug: 'genres',
  admin: {
    useAsTitle: 'slug',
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
