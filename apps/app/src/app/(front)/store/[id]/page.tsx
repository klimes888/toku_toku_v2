'use client'

import * as React from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'

import {
  StoreDetailHeader,
  type StoreHeaderModel,
} from '@/components/organisms/store-detail-header'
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
            {[
              { key: 'details', title: '상세정보' },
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
