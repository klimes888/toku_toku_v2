import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const Seats: ExtendCollectType = {
  slug: 'seats',
  labels: COLLECTION_LABELS.seats,
  access: {
    read: () => true,
    create: () => false,
    update: ({ req }) => Boolean(req?.user),
    delete: () => false,
  },
  admin: {
    useAsTitle: 'present_title',
    group: ADMIN_GROUPS.STORES,
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'present_title',
      type: 'text',
      required: true,
    },
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: { en: 'Table', ko: '테이블' }, value: 'table' },
        { label: { en: 'Counter', ko: '카운터' }, value: 'counter' },
        { label: { en: 'Room', ko: '룸' }, value: 'room' },
        { label: { en: 'Book', ko: '대절' }, value: 'booking' },
        {
          label: { en: 'Private room', ko: '개별실', ja: '個室' },
          value: 'private_room',
        },
        {
          label: { en: 'Digging kotatsu', ko: '코타츠', ja: '掘りごたつ' },
          value: 'digging_kotatsu',
        },
        {
          label: { en: 'Stand bar', ko: '스탠드바', ja: '立ち飲み席' },
          value: 'stand_bar',
        },
        {
          label: { en: 'Semi private room', ko: '스탠드바', ja: '半個室' },
          value: 'semi_private_room',
        },
        {
          label: { en: 'Terrace', ko: '테라스', ja: 'テラス' },
          value: 'terrace',
        },
        {
          label: { en: 'Separation', ko: '별채', ja: '離れ' },
          value: 'Separation',
        },
      ],
    },
    {
      name: 'thumbnail',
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

//  "完全個室"
// "カウンター"
// "座敷"
// "掘りごたつ"
// "立ち飲み席"
// "半個室"
// "テラス"
// "離れ"
