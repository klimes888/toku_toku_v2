import { ExtendCollectType } from '@/collections/shared'

export const Menus: ExtendCollectType = {
  slug: 'menus',
  admin: {
    useAsTitle: 'title',
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'textarea',
    },
    {
      name: 'price',
      type: 'number',
      required: true,
      min: 0,
    },
    {
      name: 'currency',
      type: 'text',
      required: true,
      defaultValue: 'JPY',
    },
    {
      name: 'thumbnail',
      label: {
        en: 'Menu Thumbnail',
        ko: '메뉴 썸네일',
      },
      type: 'relationship',
      relationTo: 'images',
      unique: true,
    },
    {
      name: 'thumbnail_url',
      type: 'text',
    },
    {
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
    }
  ],
}

