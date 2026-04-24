import { ExtendCollectType } from '@/collections/shared'

export const Menus: ExtendCollectType = {
  slug: 'menus',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'store', 'group', 'type', 'price_amount'],
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'group',
      type: 'relationship',
      relationTo: 'menu-groups',
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: 'Menu', value: 'menu' },
        { label: 'Party', value: 'party' },
      ],
      defaultValue: 'menu',
    },
    {
      name: 'title',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: ''
      }
    },
    {
      name: 'description',
      type: 'json',
      defaultValue: {
        en: '',
        ja: '',
        ko: ''
      }
    },
    {
      name: 'price_amount',
      type: 'number',
      min: 0,
    },
    {
      name: 'price_text',
      type: 'text',
    },
    {
      name: 'currency',
      type: 'text',
      required: true,
      defaultValue: 'JPY',
    },
    {
      name: 'price_note',
      type: 'text',
    },
    {
      name: 'is_signature',
      type: 'checkbox',
      defaultValue: false,
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'thumbnail',
      label: {
        en: 'Menu Thumbnail',
        ko: '메뉴 썸네일',
      },
      type: 'relationship',
      relationTo: 'images',
      hasMany: true,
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
    },
  ],
}
