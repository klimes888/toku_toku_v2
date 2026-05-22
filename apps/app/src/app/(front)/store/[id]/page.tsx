'use client'

import * as React from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'

import {
  StoreDetailHeader,
  type StoreHeaderModel,
} from '@/components/organisms/store-detail-header'
import {
  StoreDetailInfoTab,
  type StoreDetailInfoModel,
} from '@/components/organisms/store-detail-info-tab'
import {
  StoreDetailMenuTab,
  type StoreMenuGroupModel,
  type StoreMenuItemModel,
} from '@/components/organisms/store-detail-menu-tab'
import {
  StoreDetailReviewsTab,
  type StoreReviewModel,
} from '@/components/organisms/store-detail-reviews-tab'
import {
  StoreDetailPhotosTab,
  type PhotoItem,
} from '@/components/organisms/store-detail-photos-tab'
import {
  StoreDetailMatchingTab,
  type StoreDetailMatchingModel,
} from '@/components/organisms/store-detail-matching-tab'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent } from '@/components/ui/card'
import { useI18n } from '@/i18n/i18nProvider'

function dummyStoreImage(seed: string) {
  // Public placeholder image URL. Replace with real image URLs from server later.
  return `https://placehold.co/1600x900/png?text=${encodeURIComponent(seed)}`
}

const DUMMY_STORE: StoreHeaderModel = {
  id: 'store_1',
  images: [
    { id: 'img_1', alt: 'store image 1', src: dummyStoreImage('TOKU-1') },
    { id: 'img_2', alt: 'store image 2', src: dummyStoreImage('TOKU-2') },
    { id: 'img_3', alt: 'store image 3', src: dummyStoreImage('TOKU-3') },
  ],
  present_title: '이자카야 토쿠',
  name: {
    ko: '이자카야 토쿠',
    ja: '居酒屋トク',
    en: 'Izakaya Toku',
  },
  categories: ['이자카야', '야키토리', '사케바'],
  location_summary: '후쿠오카 · 하카타',
  price_per_person: '3,000엔 ~ 5,000엔',
  solo_level: 4,
  mood_tags: ['조용함', '로컬', '데이트', '카운터석', '혼술 환영'],
  rating: 8.1,
  rating_summaries: [
    {
      service_type: 'tabelog',
      service_url: 'https://tabelog.com/fukuoka/A4001/A400108/40070957/',
      review_count: 11,
      rating: 3.03,
    },
    {
      service_type: 'google',
      service_url:
        'https://www.google.com/maps/place/%E3%81%86%E3%81%A9%E3%82%93%E3%82%A6%E3%82%A8%E3%82%B9%E3%83%88+%E9%BA%A6%E9%87%8E%E5%BA%97/',
      review_count: 344,
      rating: 4.4,
    },
  ],
  business_status: 'open',
  popularity_now: { label: '보통', level: 3 },
  ai_summary: {
    ko: '카운터 중심의 아늑한 분위기. 퇴근 후 혼술이나 가벼운 대화에 잘 맞아요.',
    ja: 'カウンター中心で落ち着いた雰囲気。仕事帰りの一人飲みにもおすすめ。',
    en: 'A cozy counter-focused spot, great for solo drinks after work.',
  },
  telephone: '+81-00-0000-0000',
}

function dummyMenuThumb(seed: string) {
  return `https://placehold.co/320x320/png?text=${encodeURIComponent(seed)}`
}

const DUMMY_MENU_GROUPS: StoreMenuGroupModel[] = [
  {
    id: 'g_reco',
    order: 1,
    title: { ko: '추천 메뉴', ja: 'おすすめ', en: 'Recommended' },
    description: {
      ko: '처음 방문이라면 여기부터.',
      ja: '初めてならここから。',
      en: 'Start here if it’s your first time.',
    },
  },
  {
    id: 'g_yakitori',
    order: 2,
    title: { ko: '야키토리', ja: '焼き鳥', en: 'Yakitori' },
  },
  { id: 'g_fried', order: 3, title: { ko: '튀김', ja: '揚げ物', en: 'Fried' } },
  { id: 'g_sake', order: 4, title: { ko: '사케', ja: '日本酒', en: 'Sake' } },
  {
    id: 'g_highball',
    order: 5,
    title: { ko: '하이볼', ja: 'ハイボール', en: 'Highball' },
  },
  {
    id: 'g_course',
    order: 6,
    title: { ko: '코스', ja: 'コース', en: 'Course' },
  },
]

const DUMMY_MENUS: StoreMenuItemModel[] = [
  {
    id: 'm_sig_1',
    order: 1,
    group: 'g_reco',
    type: 'food',
    is_signature: true,
    is_popular: true,
    categories: ['추천', '꼬치', '카운터 인기'],
    thumbnail: { src: dummyMenuThumb('SIGNATURE') },
    images: [
      { src: dummyMenuThumb('SIGNATURE-1') },
      { src: dummyMenuThumb('SIGNATURE-2') },
      { src: dummyMenuThumb('SIGNATURE-3') },
    ],
    title: {
      ko: '명란 치즈 야키',
      ja: '明太チーズ焼き',
      en: 'Mentaiko Cheese Grill',
    },
    description: {
      ko: '짭짤한 명란과 고소한 치즈의 조합. 사케에 잘 어울려요.',
      ja: '明太子とチーズの鉄板コンビ。日本酒にも相性抜群。',
      en: 'Salty mentaiko with rich cheese. Great with sake.',
    },
    price_amount: 680,
    currency: 'JPY',
    price_note: '세금 포함(더미)',
  },
  {
    id: 'm_sig_2',
    order: 2,
    group: 'g_reco',
    type: 'drink',
    is_signature: true,
    is_popular: true,
    categories: ['추천', '사케'],
    thumbnail: { src: dummyMenuThumb('SAKE') },
    title: {
      ko: '사케 3종 테이스팅',
      ja: '日本酒3種飲み比べ',
      en: 'Sake Tasting Set (3)',
    },
    description: {
      ko: '오늘의 추천 사케 3잔을 가볍게 비교해볼 수 있어요.',
      ja: '本日のおすすめ3杯を飲み比べできます。',
      en: 'Compare three recommended sakes of the day.',
    },
    price_text: '¥1,200〜',
    price_note: '구성은 매일 달라요(더미)',
  },
  {
    id: 'm_yt_1',
    order: 1,
    group: 'g_yakitori',
    type: 'food',
    is_popular: true,
    categories: ['꼬치'],
    thumbnail: { src: dummyMenuThumb('TORI') },
    title: {
      ko: '닭다리 소금구이',
      ja: 'もも（塩）',
      en: 'Chicken Thigh (Salt)',
    },
    description: {
      ko: '겉은 바삭, 속은 촉촉하게 구워요.',
      ja: '外はパリッと中はジューシー。',
      en: 'Crispy outside, juicy inside.',
    },
    price_amount: 220,
    currency: 'JPY',
  },
  {
    id: 'm_yt_2',
    order: 2,
    group: 'g_yakitori',
    type: 'food',
    categories: ['꼬치', '추천'],
    thumbnail: null,
    title: { ko: '파 닭꼬치', ja: 'ねぎま', en: 'Negima' },
    description: {
      ko: '파의 단맛과 닭의 풍미가 좋아요.',
      ja: 'ネギの甘みと鶏の旨み。',
      en: 'Sweet scallion with savory chicken.',
    },
    price_amount: 200,
    currency: 'JPY',
  },
  {
    id: 'm_f_1',
    order: 1,
    group: 'g_fried',
    type: 'food',
    is_popular: true,
    categories: ['튀김'],
    thumbnail: { src: dummyMenuThumb('FRIED') },
    images: [
      { src: dummyMenuThumb('FRIED-1') },
      { src: dummyMenuThumb('FRIED-2') },
    ],
    title: { ko: '가라아게', ja: '唐揚げ', en: 'Karaage' },
    description: {
      ko: '바삭하게 튀긴 닭튀김. 레몬과 함께.',
      ja: 'カリッと揚げた鶏の唐揚げ。レモン添え。',
      en: 'Crispy fried chicken with lemon.',
    },
    price_text: '¥580',
  },
  {
    id: 'm_sake_1',
    order: 1,
    group: 'g_sake',
    type: 'drink',
    categories: ['사케', '드라이'],
    thumbnail: { src: dummyMenuThumb('DRY') },
    title: { ko: '준마이(드라이)', ja: '純米（辛口）', en: 'Junmai (Dry)' },
    description: {
      ko: '깔끔하고 드라이한 타입.',
      ja: 'すっきり辛口タイプ。',
      en: 'Clean and dry profile.',
    },
    price_text: '글라스 ¥650〜',
  },
  {
    id: 'm_hb_1',
    order: 1,
    group: 'g_highball',
    type: 'drink',
    categories: ['하이볼', '상큼'],
    thumbnail: { src: dummyMenuThumb('HB') },
    title: { ko: '유자 하이볼', ja: 'ゆずハイボール', en: 'Yuzu Highball' },
    description: {
      ko: '상큼한 유자 향으로 가볍게.',
      ja: 'ゆずの香りで爽やかに。',
      en: 'Light and refreshing with yuzu aroma.',
    },
    price_amount: 550,
    currency: 'JPY',
  },
  {
    id: 'm_course_1',
    order: 1,
    group: 'g_course',
    type: 'party',
    categories: ['코스', '예약'],
    thumbnail: { src: dummyMenuThumb('COURSE') },
    title: {
      ko: '가벼운 안주 코스',
      ja: 'おつまみコース',
      en: 'Light Snacks Course',
    },
    description: {
      ko: '제철 안주 위주의 구성. 2인 이상 추천(더미).',
      ja: '季節のおつまみ中心。2名様以上おすすめ（ダミー）。',
      en: 'Seasonal snacks-focused set. Recommended for 2+ (dummy).',
    },
    price_text: '¥2,500 / 1인',
    price_note: '사전 예약 권장(더미)',
  },
]

function dummyReviewImage(seed: string) {
  return `https://placehold.co/900x900/png?text=${encodeURIComponent(seed)}`
}

const DUMMY_REVIEWS: StoreReviewModel[] = [
  {
    id: 'r1',
    profile: {
      id: 'p1',
      nickname: '텐진혼술러',
      avatar_url: null,
    },
    ratings: { drink: 4.6, mood: 4.8, food: 4.4, value: 4.2, overall: 4.6 },
    body: '카운터석이 편하고 사케 추천이 정말 좋았어요. 조용히 한 잔하기 좋은 톤이라 재방문 의사 있습니다.',
    average_spend: 4200,
    images: [
      { id: 'r1i1', src: dummyReviewImage('REVIEW-1') },
      { id: 'r1i2', src: dummyReviewImage('REVIEW-2') },
    ],
    like_count: 12,
    liked_by_me: true,
    createdAt: '2026-05-12T19:12:00.000Z',
    updatedAt: '2026-05-13T09:10:00.000Z',
  },
  {
    id: 'r2',
    profile: {
      id: 'p2',
      nickname: '사케초보',
      avatar_url: null,
    },
    ratings: { drink: 4.2, mood: 4.3, food: 4.1, value: 4.0, overall: 4.2 },
    body: '테이스팅 세트로 취향 찾기 좋았습니다. 설명도 부담 없었고, 안주가 깔끔해요.',
    average_spend: 3800,
    images: [{ id: 'r2i1', src: dummyReviewImage('SAKE-SET') }],
    like_count: 5,
    liked_by_me: false,
    createdAt: '2026-05-10T17:30:00.000Z',
    updatedAt: null,
  },
  {
    id: 'r3',
    profile: {
      id: 'p3',
      nickname: '하카타러버',
      avatar_url: null,
    },
    ratings: { drink: 4.0, mood: 4.5, food: 4.2, value: 3.8, overall: 4.1 },
    body: '피크타임엔 조금 붐비지만 분위기는 따뜻합니다. 가라아게 추천!',
    average_spend: 4500,
    images: [],
    like_count: 9,
    liked_by_me: false,
    createdAt: '2026-04-28T20:02:00.000Z',
    updatedAt: null,
  },
  {
    id: 'r4',
    profile: {
      id: 'p4',
      nickname: '야키토리장인',
      avatar_url: null,
    },
    ratings: { drink: 3.8, mood: 4.1, food: 4.6, value: 4.0, overall: 4.2 },
    body: '꼬치 굽기 상태가 아주 좋아요. 소금 간도 과하지 않고, 맥주랑 잘 맞습니다.',
    average_spend: 3200,
    images: [{ id: 'r4i1', src: dummyReviewImage('YAKITORI') }],
    like_count: 3,
    liked_by_me: false,
    createdAt: '2026-04-20T18:40:00.000Z',
    updatedAt: '2026-04-21T10:12:00.000Z',
  },
  {
    id: 'r5',
    profile: {
      id: 'p5',
      nickname: '데이트코스',
      avatar_url: null,
    },
    ratings: { drink: 4.1, mood: 4.7, food: 4.0, value: 3.9, overall: 4.3 },
    body: '조도가 낮고 대화하기 좋아서 데이트에 추천해요. 자리 수가 적어서 예약하면 좋을 듯.',
    average_spend: 5200,
    images: [],
    like_count: 7,
    liked_by_me: true,
    createdAt: '2026-03-30T13:10:00.000Z',
    updatedAt: null,
  },
  {
    id: 'r6',
    profile: {
      id: 'p6',
      nickname: '현지인픽',
      avatar_url: null,
    },
    ratings: { drink: 4.3, mood: 4.2, food: 4.3, value: 4.1, overall: 4.3 },
    body: '관광지 느낌보다 동네 단골 분위기라 좋았습니다. 사케 라인업이 날마다 바뀌는 것도 재미.',
    average_spend: 4000,
    images: [{ id: 'r6i1', src: dummyReviewImage('NIGHT') }],
    like_count: 2,
    liked_by_me: false,
    createdAt: '2026-03-12T12:00:00.000Z',
    updatedAt: null,
  },
]

function dummyPhoto(seed: string) {
  return `https://placehold.co/1200x1200/png?text=${encodeURIComponent(seed)}`
}

const DUMMY_PHOTOS: PhotoItem[] = [
  {
    id: 'ph1',
    src: dummyPhoto('STORE-1'),
    category: 'store',
    caption: { ko: '입구 등불', ja: '入口の提灯', en: 'Lantern entrance' },
    source: 'admin',
    sourceType: '관리자',
    createdAt: '2026-05-01T12:00:00.000Z',
    order: 1,
  },
  {
    id: 'ph2',
    src: dummyPhoto('STORE-2'),
    category: 'store',
    caption: { ko: '카운터석', ja: 'カウンター席', en: 'Counter seats' },
    source: 'admin',
    sourceType: '관리자',
    createdAt: '2026-05-02T12:00:00.000Z',
    order: 2,
  },
  {
    id: 'ph3',
    src: dummyPhoto('MENU-1'),
    category: 'menu',
    caption: {
      ko: '명란 치즈 야키',
      ja: '明太チーズ焼き',
      en: 'Mentaiko cheese grill',
    },
    source: 'menu',
    sourceType: '메뉴',
    createdAt: '2026-05-03T12:00:00.000Z',
    order: 3,
  },
  {
    id: 'ph4',
    src: dummyPhoto('MENU-2'),
    category: 'menu',
    caption: { ko: '가라아게', ja: '唐揚げ', en: 'Karaage' },
    source: 'menu',
    sourceType: '메뉴',
    createdAt: '2026-05-04T12:00:00.000Z',
    order: 4,
  },
  {
    id: 'ph5',
    src: dummyPhoto('SEAT-1'),
    category: 'seat',
    caption: { ko: '테이블석', ja: 'テーブル席', en: 'Table seats' },
    source: 'admin',
    sourceType: '좌석',
    createdAt: '2026-05-05T12:00:00.000Z',
    order: 5,
  },
  {
    id: 'ph6',
    src: dummyPhoto('REVIEW-1'),
    category: 'review',
    caption: { ko: '리뷰 사진', ja: '口コミ写真', en: 'Review photo' },
    source: 'user',
    sourceType: '리뷰',
    createdAt: '2026-05-06T12:00:00.000Z',
    order: 6,
  },
  {
    id: 'ph7',
    src: dummyPhoto('STORE-3'),
    category: 'store',
    caption: { ko: '내부 조도', ja: '店内の照明', en: 'Interior lighting' },
    source: 'admin',
    sourceType: '관리자',
    createdAt: '2026-05-07T12:00:00.000Z',
    order: 7,
  },
  {
    id: 'ph8',
    src: dummyPhoto('STORE-4'),
    category: 'store',
    caption: { ko: '벽면 장식', ja: '壁の飾り', en: 'Wall decor' },
    source: 'admin',
    sourceType: '관리자',
    createdAt: '2026-05-08T12:00:00.000Z',
    order: 8,
  },
  {
    id: 'ph9',
    src: dummyPhoto('MENU-3'),
    category: 'menu',
    caption: { ko: '사케 테이스팅', ja: '日本酒飲み比べ', en: 'Sake tasting' },
    source: 'menu',
    sourceType: '메뉴',
    createdAt: '2026-05-09T12:00:00.000Z',
    order: 9,
  },
  {
    id: 'ph10',
    src: dummyPhoto('SEAT-2'),
    category: 'seat',
    caption: { ko: '좌석 간격', ja: '席の間隔', en: 'Seat spacing' },
    source: 'admin',
    sourceType: '좌석',
    createdAt: '2026-05-10T12:00:00.000Z',
    order: 10,
  },
  {
    id: 'ph11',
    src: dummyPhoto('REVIEW-2'),
    category: 'review',
    caption: { ko: '리뷰 사진 2', ja: '口コミ写真2', en: 'Review photo 2' },
    source: 'user',
    sourceType: '리뷰',
    createdAt: '2026-05-11T12:00:00.000Z',
    order: 11,
  },
  {
    id: 'ph12',
    src: dummyPhoto('STORE-5'),
    category: 'store',
    caption: { ko: '바 자리', ja: 'バーカウンター', en: 'Bar counter' },
    source: 'admin',
    sourceType: '관리자',
    createdAt: '2026-05-12T12:00:00.000Z',
    order: 12,
  },
  {
    id: 'ph13',
    src: dummyPhoto('STORE-6'),
    category: 'store',
    caption: { ko: '테이블 분위기', ja: 'テーブルの雰囲気', en: 'Table mood' },
    source: 'admin',
    sourceType: '관리자',
    createdAt: '2026-05-13T12:00:00.000Z',
    order: 13,
  },
  {
    id: 'ph14',
    src: dummyPhoto('MENU-4'),
    category: 'menu',
    caption: { ko: '야키토리', ja: '焼き鳥', en: 'Yakitori' },
    source: 'menu',
    sourceType: '메뉴',
    createdAt: '2026-05-14T12:00:00.000Z',
    order: 14,
  },
]

const DUMMY_MATCHING_MODEL: StoreDetailMatchingModel = {
  isLoggedIn: true, // toggle to false to see non-logged-in UI
  audienceGenderRatio: {
    male: 58,
    female: 42,
    unknown: 0,
    sampleSize: 38,
    confidence: 0.7,
  },
  storeStrongFeatures: [
    {
      key: 'drink',
      title: { ko: '사케 추천이 강해요', ja: '日本酒の提案が得意', en: 'Great sake picks' },
      description: {
        ko: '드라이부터 부드러운 타입까지 취향에 맞게 추천해줘요.',
        ja: '辛口からまろやかまで好みに合わせて提案。',
        en: 'They recommend sakes by preference, from dry to mellow.',
      },
      storeScore: 90,
      score: 88,
      tone: 'positive',
    },
    {
      key: 'mood',
      title: { ko: '조용한 조도', ja: '落ち着いた照明', en: 'Calm lighting' },
      description: {
        ko: '대화하기 좋은 톤이라 혼술/데이트 모두 잘 맞아요.',
        ja: '会話しやすい雰囲気で一人飲みやデートにも。',
        en: 'Comfortable for conversation; works for solo and dates.',
      },
      storeScore: 86,
      score: 84,
      tone: 'positive',
    },
    {
      key: 'companions',
      title: { ko: '카운터 중심', ja: 'カウンター中心', en: 'Counter-focused' },
      description: {
        ko: '혼자 방문해도 부담이 적고, 바텐더와 거리감이 좋아요.',
        ja: '一人でも入りやすく、距離感がちょうどいい。',
        en: 'Easy to visit alone with a comfortable distance.',
      },
      storeScore: 88,
      score: 86,
      tone: 'positive',
    },
    {
      key: 'store_type',
      title: { ko: '로컬 무드', ja: 'ローカル感', en: 'Local vibe' },
      description: {
        ko: '관광지 느낌보다 동네 단골의 편안함에 가까워요.',
        ja: '観光地よりも地元の常連感が強め。',
        en: 'Feels more like a neighborhood regular spot than a tourist place.',
      },
      storeScore: 83,
      score: 80,
      tone: 'neutral',
    },
  ],
  recommendationReasons: [
    '카운터 중심이라 혼자 방문해도 어색하지 않아요.',
    '사케 라인업이 자주 바뀌어 취향 찾기 좋아요.',
    '과하지 않은 조도와 음악으로 대화가 편해요.',
  ],
  forWho: [
    {
      key: 'purpose',
      title: { ko: '혼술', ja: '一人飲み', en: 'Solo drinks' },
      description: {
        ko: '카운터석과 조도 톤이 혼자 방문에 잘 맞아요.',
        ja: 'カウンター席と照明が一人飲みに相性◎',
        en: 'Counter seating and lighting suit solo visits.',
      },
      score: 88,
      tone: 'positive',
    },
    {
      key: 'purpose',
      title: { ko: '데이트', ja: 'デート', en: 'Date' },
      description: {
        ko: '대화하기 좋은 볼륨감. 짧게 한 잔하기 좋아요.',
        ja: '会話しやすい音量。軽く一杯に。',
        en: 'Conversation-friendly volume for a quick drink.',
      },
      score: 82,
      tone: 'positive',
    },
    {
      key: 'drink',
      title: { ko: '사케 입문', ja: '日本酒入門', en: 'Sake beginners' },
      description: {
        ko: '테이스팅/추천이 있어 부담 없이 시작할 수 있어요.',
        ja: '飲み比べや提案があり始めやすい。',
        en: 'Tasting and guidance make it approachable.',
      },
      score: 85,
      tone: 'positive',
    },
    {
      key: 'mood',
      title: { ko: '조용한 대화', ja: '静かな会話', en: 'Quiet chat' },
      description: {
        ko: '시끄럽지 않은 편이라 대화 목적에 좋아요.',
        ja: '比較的静かで会話目的に向く。',
        en: 'Not too loud, suitable for chatting.',
      },
      score: 84,
      tone: 'positive',
    },
  ],
  loginCta: {
    title: {
      ko: '로그인하고 개인 매칭을 확인해보세요',
      ja: 'ログインして相性を確認',
      en: 'Log in to see your match',
    },
    description: {
      ko: '개인 매칭률, 카테고리별 점수, 취향 비교 차트를 볼 수 있어요.',
      ja: '相性スコアやカテゴリ別、レーダー比較が見られます。',
      en: 'See your match rate, category scores, and preference comparison.',
    },
    buttonLabel: { ko: '로그인', ja: 'ログイン', en: 'Log in' },
  },
  matchSummary: {
    matchRate: 86,
    grade: 'A',
    confidenceScore: 78,
    preferenceCompleteness: 64,
  },
  personalReasons: [
    '“조용한 바톤”을 선호하는 편이라 조도/음악 톤이 잘 맞아요.',
    '사케 취향이 “드라이/깔끔” 쪽이라 추천 리스트와 방향이 비슷해요.',
    '혼술 레벨을 높게 설정해두어 카운터 좌석 비중이 큰 매장이 적합해요.',
  ],
  categoryScores: [
    { key: 'drink', label: { ko: '술', ja: 'お酒', en: 'Drinks' }, score: 90 },
    { key: 'food', label: { ko: '음식', ja: '料理', en: 'Food' }, score: 82 },
    {
      key: 'mood',
      label: { ko: '분위기', ja: '雰囲気', en: 'Mood' },
      score: 88,
    },
    {
      key: 'purpose',
      label: { ko: '목적', ja: '目的', en: 'Purpose' },
      score: 79,
    },
    {
      key: 'budget',
      label: { ko: '예산', ja: '予算', en: 'Budget' },
      score: 74,
    },
  ],
  radarData: [
    {
      key: 'quiet',
      label: { ko: '조용함', ja: '静か', en: 'Quiet' },
      user: 78,
      store: 86,
    },
    {
      key: 'solo',
      label: { ko: '혼술', ja: '一人飲み', en: 'Solo' },
      user: 92,
      store: 88,
    },
    {
      key: 'local',
      label: { ko: '로컬', ja: 'ローカル', en: 'Local' },
      user: 70,
      store: 83,
    },
    {
      key: 'sake',
      label: { ko: '사케', ja: '日本酒', en: 'Sake' },
      user: 85,
      store: 90,
    },
    {
      key: 'chat',
      label: { ko: '대화', ja: '会話', en: 'Chat' },
      user: 66,
      store: 74,
    },
  ],
  matchedFeatures: [
    {
      key: 'mood',
      title: { ko: '조용한 무드', ja: '落ち着いた雰囲気', en: 'Calm mood' },
      description: {
        ko: '조도/음악 톤이 취향과 비슷해요.',
        ja: '照明と音量が好みに近い。',
        en: 'Lighting and volume match your preference.',
      },
      userScore: 78,
      storeScore: 86,
      score: 84,
      tone: 'positive',
    },
    {
      key: 'purpose',
      title: { ko: '카운터 혼술', ja: 'カウンター一人飲み', en: 'Counter solo' },
      description: {
        ko: '혼자 방문에 부담이 적은 구조예요.',
        ja: '一人でも入りやすい導線。',
        en: 'Layout is welcoming for solo visits.',
      },
      userScore: 92,
      storeScore: 88,
      score: 90,
      tone: 'positive',
    },
    {
      key: 'drink',
      title: { ko: '사케 추천', ja: '日本酒の提案', en: 'Sake picks' },
      description: {
        ko: '드라이 성향 선호와 매장 방향이 비슷해요.',
        ja: '辛口好みと方向性が近い。',
        en: 'Dry-leaning preferences align well.',
      },
      userScore: 85,
      storeScore: 90,
      score: 88,
      tone: 'positive',
    },
    {
      key: 'store_type',
      title: { ko: '로컬 톤', ja: 'ローカル感', en: 'Local tone' },
      description: {
        ko: '관광지보다 동네 단골 느낌을 선호한다면 좋아요.',
        ja: '観光地より地元感が好きなら◎',
        en: 'Great if you prefer local vibes over touristy places.',
      },
      userScore: 70,
      storeScore: 83,
      score: 78,
      tone: 'neutral',
    },
  ],
  mismatchFeatures: [
    {
      key: 'warning',
      title: { ko: '단체 회식', ja: '大人数の宴会', en: 'Large groups' },
      description: {
        ko: '좌석 수가 적어 5인 이상이면 사전 문의가 좋아요.',
        ja: '席数が少ないため5名以上は事前確認推奨。',
        en: 'Limited seating; check ahead for 5+ people.',
      },
      score: 42,
      tone: 'warning',
    },
    {
      key: 'warning',
      title: { ko: '피크타임 붐빔', ja: 'ピーク時の混雑', en: 'Peak-time crowd' },
      description: {
        ko: '19~21시는 웨이팅이 생길 수 있어요.',
        ja: '19〜21時は待ちが出る可能性。',
        en: 'There may be waiting between 7–9pm.',
      },
      score: 55,
      tone: 'warning',
    },
  ],
}

const DUMMY_STORE_DETAIL_INFO: Omit<
  StoreDetailInfoModel,
  keyof StoreHeaderModel
> = {
  descript: {
    ko: '하카타의 밤을 따뜻하게 밝혀주는 작은 이자카야. 카운터석 중심이라 혼자서도 편하게 한 잔할 수 있어요. 사케와 꼬치, 제철 해산물을 가볍게 즐기기 좋은 분위기입니다.',
    ja: '博多の夜をやさしく照らす小さな居酒屋。カウンター中心で一人でも入りやすく、サケと串、旬の海鮮が気軽に楽しめます。',
    en: 'A small, cozy izakaya that feels welcoming even solo. Enjoy sake, skewers, and seasonal seafood in a warm atmosphere.',
  },
  address: {
    formatted: {
      ko: '일본 〒812-0018 Fukuoka, Hakata Ward, Sumiyoshi, 1-2-3 (더미 주소)',
      ja: '日本 〒812-0018 福岡県福岡市博多区住吉1-2-3（ダミー住所）',
      en: '1-2-3 Sumiyoshi, Hakata Ward, Fukuoka 812-0018 (dummy)',
    },
    short_area: '하카타',
  },
  opened_date: '2016-04-01',
  links: {
    website: 'https://example.com',
    instagram: 'https://instagram.com/example',
    google:
      'https://www.google.com/maps/place/%E3%81%86%E3%81%A9%E3%82%93%E3%82%A6%E3%82%A8%E3%82%B9%E3%83%88+%E9%BA%A6%E9%87%8E%E5%BA%97/',
    tabelog: 'https://tabelog.com/fukuoka/A4001/A400108/40070957/',
  },
  visit: {
    payments: ['현금', '카드', '교통카드', 'PayPay'],
    seats: ['카운터', '테이블', '금연'],
    purposes: ['혼술', '데이트', '친구', '가벼운 회식'],
  },
  cautions: [
    '피크타임(19:00~21:00)은 웨이팅이 발생할 수 있어요.',
    '조용한 대화 분위기를 선호하는 분께 더 잘 맞아요.',
    '좌석 수가 적어 단체(5인 이상)는 사전 문의를 추천해요.',
  ],
  sources: ['Tabelog', 'Google', '관리자 입력(더미)'],
  business: {
    status_label: '영업중',
    today: { open: '17:00', close: '00:30', last_order: '00:00' },
    weekly: [
      { day_label: '월', open: '17:00', close: '00:30', last_order: '00:00' },
      { day_label: '화', open: '17:00', close: '00:30', last_order: '00:00' },
      { day_label: '수', open: '17:00', close: '00:30', last_order: '00:00' },
      { day_label: '목', open: '17:00', close: '00:30', last_order: '00:00' },
      { day_label: '금', open: '17:00', close: '01:00', last_order: '00:30' },
      { day_label: '토', open: '16:00', close: '01:00', last_order: '00:30' },
      {
        day_label: '일',
        open: '-',
        close: '-',
        last_order: '-',
        note: '휴무',
      },
    ],
  },
  recommendation: {
    title: {
      ko: '당신의 “잔잔한 밤 + 카운터 혼술” 취향에 딱 맞아요.',
      ja: '「落ち着いた夜 + カウンター一人飲み」好みにぴったり。',
      en: 'Great match for a calm night and a counter-seat solo drink.',
    },
    points: [
      {
        ko: '카운터 중심이라 혼자 방문하기 편해요.',
        ja: 'カウンター中心で一人でも入りやすい。',
        en: 'Counter-focused seating makes solo visits easy.',
      },
      {
        ko: '사케 라인업이 다양하고 설명이 친절한 편이에요.',
        ja: '日本酒のラインナップが豊富で説明も丁寧。',
        en: 'A solid sake lineup with friendly guidance.',
      },
      {
        ko: '과하지 않은 조도와 음악으로 대화하기 좋아요.',
        ja: '照明と音楽が控えめで会話しやすい。',
        en: 'Lighting and music are subdued for comfortable conversation.',
      },
    ],
  },
}

const TAB_KEYS = ['details', 'menu', 'reviews', 'photos', 'matching'] as const
type TabKey = (typeof TAB_KEYS)[number]

function isTabKey(value: string | null): value is TabKey {
  return value != null && (TAB_KEYS as readonly string[]).includes(value)
}

export default function StoreDetailPage() {
  const { locale } = useI18n()
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const searchParams = useSearchParams()
  const id = params?.id ?? 'unknown'

  const store = React.useMemo<StoreHeaderModel>(
    () => ({ ...DUMMY_STORE, id }),
    [id],
  )

  const storeInfo = React.useMemo<StoreDetailInfoModel>(() => {
    // Merge in details-tab-only dummy fields while keeping header model stable.
    return {
      ...store,
      ...DUMMY_STORE_DETAIL_INFO,
      links: {
        ...DUMMY_STORE_DETAIL_INFO.links,
        tabelog:
          store.rating_summaries.find((s) => s.service_type === 'tabelog')
            ?.service_url ?? DUMMY_STORE_DETAIL_INFO.links.tabelog,
        google:
          store.rating_summaries.find((s) => s.service_type === 'google')
            ?.service_url ?? DUMMY_STORE_DETAIL_INFO.links.google,
      },
    }
  }, [store])

  const tabParam = searchParams.get('tab')
  const activeTab: TabKey = isTabKey(tabParam) ? tabParam : 'details'

  const setActiveTab = (next: TabKey) => {
    const nextParams = new URLSearchParams(searchParams.toString())
    nextParams.set('tab', next)
    const qs = nextParams.toString()
    router.replace(qs ? `?${qs}` : '?', { scroll: false })
  }

  return (
    <main className="dark min-h-screen bg-background text-foreground">
      <div className="relative">
        <StoreDetailHeader locale={locale} store={store} />

        <section className="mx-auto w-full max-w-[960px] px-4 pb-20 md:px-6">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as TabKey)}
            className="w-full"
          >
            <div className="sticky top-0 z-10 -mx-4 border-b border-border bg-[rgba(14,14,16,0.78)] px-4 py-3 backdrop-blur-sm md:-mx-6 md:px-6">
              <TabsList className="h-9 w-full justify-start overflow-x-auto">
                <TabsTrigger value="details" className="px-3 text-xs">
                  상세정보
                </TabsTrigger>
                <TabsTrigger value="menu" className="px-3 text-xs">
                  메뉴
                </TabsTrigger>
                <TabsTrigger value="reviews" className="px-3 text-xs">
                  리뷰
                </TabsTrigger>
                <TabsTrigger value="photos" className="px-3 text-xs">
                  사진
                </TabsTrigger>
                <TabsTrigger value="matching" className="px-3 text-xs">
                  추천 / 매칭
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="details" className="mt-4">
              <StoreDetailInfoTab locale={locale} store={storeInfo} />
            </TabsContent>

            <TabsContent value="menu" className="mt-4">
              <StoreDetailMenuTab
                locale={locale}
                menuGroups={DUMMY_MENU_GROUPS}
                menus={DUMMY_MENUS}
              />
            </TabsContent>

            <TabsContent value="reviews" className="mt-4">
              <StoreDetailReviewsTab
                initialReviews={DUMMY_REVIEWS}
                pageSize={5}
              />
            </TabsContent>

            <TabsContent value="photos" className="mt-4">
              <StoreDetailPhotosTab
                locale={locale}
                photos={DUMMY_PHOTOS}
                pageSize={12}
              />
            </TabsContent>

            <TabsContent value="matching" className="mt-4">
              <StoreDetailMatchingTab
                locale={locale}
                model={DUMMY_MATCHING_MODEL}
              />
            </TabsContent>
          </Tabs>
        </section>
      </div>
    </main>
  )
}
