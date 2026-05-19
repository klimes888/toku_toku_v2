'use client'

import * as React from 'react'
import { useParams } from 'next/navigation'

import { StoreDetailHeader, type StoreHeaderModel } from '@/components/organisms/store-detail-header'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent } from '@/components/ui/card'
import { useI18n } from '@/i18n/i18nProvider'

function dummyStoreImage(seed: string) {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
    <defs>
      <linearGradient id="bg" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stop-color="#0b0b0c"/>
        <stop offset="1" stop-color="#141012"/>
      </linearGradient>
      <radialGradient id="lantern" cx="35%" cy="25%" r="55%">
        <stop offset="0" stop-color="#e04d3a" stop-opacity="0.70"/>
        <stop offset="0.55" stop-color="#e04d3a" stop-opacity="0.10"/>
        <stop offset="1" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="glow" cx="78%" cy="42%" r="55%">
        <stop offset="0" stop-color="#f4624a" stop-opacity="0.45"/>
        <stop offset="0.6" stop-color="#f4624a" stop-opacity="0.08"/>
        <stop offset="1" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
      <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="12"/>
      </filter>
    </defs>

    <rect width="1600" height="900" fill="url(#bg)"/>
    <rect width="1600" height="900" fill="url(#lantern)"/>
    <rect width="1600" height="900" fill="url(#glow)"/>

    <g opacity="0.12" filter="url(#soft)">
      <path d="M0 650 C 250 560, 420 720, 760 640 C 1060 570, 1220 620, 1600 560 L1600 900 L0 900 Z" fill="#fff"/>
    </g>

    <g opacity="0.35">
      <circle cx="280" cy="220" r="56" fill="#e04d3a"/>
      <rect x="250" y="155" width="60" height="22" rx="11" fill="#f5eede" opacity="0.7"/>
      <rect x="238" y="290" width="84" height="10" rx="5" fill="#f4624a" opacity="0.55"/>
    </g>

    <g opacity="0.18">
      <text x="80" y="820" font-size="54" font-family="ui-sans-serif, system-ui" fill="#f5eede">${seed}</text>
    </g>
  </svg>`.trim()

  // Keep it simple: encode only the characters that will break a data URI.
  const encoded = encodeURIComponent(svg).replace(/'/g, '%27').replace(/"/g, '%22')
  return `data:image/svg+xml,${encoded}`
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
  internal_rating: { score: 4.6, count: 128 },
  google_rating: { score: 4.3, count: 842 },
  business_status: 'open',
  popularity_now: { label: '보통', level: 3 },
  ai_summary: {
    ko: '카운터 중심의 아늑한 분위기. 퇴근 후 혼술이나 가벼운 대화에 잘 맞아요.',
    ja: 'カウンター中心で落ち着いた雰囲気。仕事帰りの一人飲みにもおすすめ。',
    en: 'A cozy counter-focused spot, great for solo drinks after work.',
  },
  telephone: '+81-00-0000-0000',
}

export default function StoreDetailPage() {
  const { locale } = useI18n()
  const params = useParams<{ id: string }>()
  const id = params?.id ?? 'unknown'

  const store = React.useMemo<StoreHeaderModel>(() => ({ ...DUMMY_STORE, id }), [id])

  return (
    <main className="dark min-h-screen bg-background text-foreground">
      <div className="relative">
        <StoreDetailHeader locale={locale} store={store} />

        <section className="mx-auto w-full max-w-[1200px] px-4 pb-20 md:px-6">
          <Tabs defaultValue="details" className="w-full">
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
                    <p className="text-sm text-muted-foreground">{tab.title} 영역은 준비 중입니다.</p>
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
