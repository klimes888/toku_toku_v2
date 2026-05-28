import type { StoreCard } from '@/components/organisms/discovery-card-list'

export const DUMMY_STORES: StoreCard[] = [
  {
    id: 'store_1',
    imageUrl: undefined,
    name: { ko: '이자카야 토쿠', ja: '居酒屋トク', en: 'Izakaya Toku' },
    region: '후쿠오카',
    area: '하카타',
    imageSeed: 'TOKU',
    openState: 'open',
    openLabel: '영업중',
    todayHours: '17:00 ~ 01:00',
    lastOrder: '00:30',
    categories: ['이자카야', '야키토리', '사케바'],
    crowd: { label: '보통', level: 3 },
    priceCategory: '3,000엔 ~ 5,000엔',
    storeCategory: '이자카야',
    drinkCategory: '하이볼',
    rating: 4.4,
    solo: 4,
    talk: 3,
    local: 4,
    tags: ['카운터석', '사케', '혼술 환영', '조도 낮음'],
    special: ['hidden', 'retro'],
    reason: '카운터 중심이라 혼자 가도 자연스럽고, 하이볼 라인업이 좋아요.',
    coordinates: { lat: '33.5902', lng: '130.4017' },
  },
]
