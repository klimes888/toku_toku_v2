import { ExtendCollectType } from '@/collections/shared'

export const Rating: ExtendCollectType = {
  slug: 'ratings',
  access: {
    read: () => true,
    create: () => false,
    update: ({ req }) => Boolean(req?.user),
    delete: () => false,
  },
  admin: {
    useAsTitle: 'id',
  },
  fields: [
    {
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: { en: 'total', ko: '총합' }, value: 'total' },
        { label: { en: 'food', ko: '음식' }, value: 'food' },
        { label: { en: 'sevice', ko: '서비스' }, value: 'sevice' },
        { label: { en: 'mood', ko: '분위기' }, value: 'mood' },
        { label: { en: 'drink', ko: '술/음료' }, value: 'drink' },
        { label: { en: 'cost performance', ko: '가심비' }, value: 'cost_performance' },
      ],
    },
    {
      name: 'ratings',
      type: 'number',
      required: true,
      defaultValue: 0 // maximum 5
    },
    {
      name: 'section', // 어디에서 사용할 것인지
      type: 'text',
    },
  ],
}