import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

// 리뷰와 크롤링 데이터의 총합을 기준으로 평균 점수를 계산하는 컬렉션
export const Rating: ExtendCollectType = {
  slug: 'ratings',
  labels: COLLECTION_LABELS.ratings,
  access: {
    read: () => true,
    create: () => false,
    update: ({ req }) => Boolean(req?.user),
    delete: () => false,
  },
  admin: {
    useAsTitle: 'ratings',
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
      name: 'type',
      type: 'select',
      required: true,
      options: [
        { label: { en: 'total', ko: '총합' }, value: 'total' },
        { label: { en: 'food', ko: '음식' }, value: 'food' },
        { label: { en: 'sevice', ko: '서비스' }, value: 'sevice' },
        { label: { en: 'mood', ko: '분위기' }, value: 'mood' },
        { label: { en: 'drink', ko: '술/음료' }, value: 'drink' },
        {
          label: { en: 'cost performance', ko: '가심비' },
          value: 'cost_performance',
        },
      ],
    },
    {
      name: 'ratings',
      type: 'number',
      required: true,
      defaultValue: 0, // maximum 5
    },
    {
      name: 'vote_count',
      type: 'number',
      defaultValue: 0, // maximum 5
    },
    {
      name: 'section', // 어디에서 사용할 것인지
      type: 'text',
    },
  ],
}
