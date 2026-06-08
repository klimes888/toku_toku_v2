import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { FieldHook } from 'payload'

const generateSlug: FieldHook = ({ value, data }) => {
  // 이미 slug가 있으면 그대로 사용
  if (value) return value

  // title.en 가져오기
  const titleEn = data?.title?.en

  if (!titleEn) return value

  // slugify 처리 (간단 버전)
  return titleEn
    .toLowerCase()
    .replace(/ /g, '-')
    .replace(/[^\w-]+/g, '')
}

export const Menus: ExtendCollectType = {
  slug: 'menus',
  labels: COLLECTION_LABELS.menus,
  admin: {
    useAsTitle: 'present_title',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: ['present_title', 'store', 'group', 'type', 'price_amount'],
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
        { label: 'Food', value: 'food' },
        { label: 'Party', value: 'party' },
        { label: 'Drink', value: 'drink' },
        { label: 'Info', value: 'info' },
      ],
      defaultValue: 'food',
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      hooks: {
        beforeValidate: [generateSlug],
      },
    },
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
      name: 'description',
      type: 'json',
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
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
      name: 'is_popular',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: '가게에서 고객에게 인기 있는 메뉴',
      },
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
      name: 'categories',
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
    },
  ],
}
