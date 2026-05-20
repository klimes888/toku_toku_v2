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

            {[
              { key: 'menu', title: '메뉴' },
              { key: 'reviews', title: '리뷰' },
              { key: 'photos', title: '사진' },
              { key: 'matching', title: '추천 / 매칭' },
            ].map((tab) => (
              <TabsContent key={tab.key} value={tab.key} className="mt-4">
                <Card className="bg-card/55">
                  <CardContent className="p-6">
                    <p className="text-sm text-muted-foreground">
                      {tab.title} 영역은 준비 중입니다.
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>
        </section>
      </div>
    </main>
  )
}
