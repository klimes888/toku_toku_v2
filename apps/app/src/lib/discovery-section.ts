import type { AppLocale } from '@/i18n/locales'

export const DISCOVERY_SECTION_THEMES = [
  'match',
  'popular',
  'trending',
  'latest',
] as const

export type DiscoverySectionTheme = (typeof DISCOVERY_SECTION_THEMES)[number]

type LocalizedCopy = {
  en: string
  ja: string
  ko: string
}

type DiscoverySectionConfig = {
  description: LocalizedCopy
  sort: DiscoverySectionTheme
  title: LocalizedCopy
}

const DISCOVERY_SECTION_CONFIG: Record<DiscoverySectionTheme, DiscoverySectionConfig> =
  {
    match: {
      description: {
        ko: '내 취향 신호를 바탕으로 우선 추천되는 매장입니다.',
        ja: 'あなたの好みのシグナルをもとに優先表示される店舗です。',
        en: 'Stores prioritized based on your taste signals.',
      },
      sort: 'match',
      title: {
        ko: '나와 매칭 된 매장',
        ja: 'あなたに合う店舗',
        en: 'Stores Matched to You',
      },
    },
    popular: {
      description: {
        ko: '지금 가장 주목받는 매장을 먼저 확인하세요.',
        ja: '今もっとも注目されている店舗を先に確認できます。',
        en: 'See the stores getting the most attention right now.',
      },
      sort: 'popular',
      title: {
        ko: '인기 매장',
        ja: '人気の店舗',
        en: 'Popular Stores',
      },
    },
    trending: {
      description: {
        ko: '최근 조회 추세가 빠르게 오르는 매장입니다.',
        ja: '最近の注目度が急上昇している店舗です。',
        en: 'Stores with a rising recent trend.',
      },
      sort: 'trending',
      title: {
        ko: '현재 인기 상승 중',
        ja: '急上昇中の店舗',
        en: 'Trending Up',
      },
    },
    latest: {
      description: {
        ko: '최근 정보가 갱신된 매장을 모았습니다.',
        ja: '最近情報が更新された店舗を集めました。',
        en: 'Stores with the latest updates.',
      },
      sort: 'latest',
      title: {
        ko: '최근 업데이트',
        ja: '最近更新された店舗',
        en: 'Recently Updated',
      },
    },
  }

export function isDiscoverySectionTheme(
  value: string | null | undefined,
): value is DiscoverySectionTheme {
  return DISCOVERY_SECTION_THEMES.includes(value as DiscoverySectionTheme)
}

export function getDiscoverySectionThemeConfig(
  theme: DiscoverySectionTheme,
  locale: AppLocale,
) {
  const config = DISCOVERY_SECTION_CONFIG[theme]

  return {
    description:
      config.description[locale] ||
      config.description.ko ||
      config.description.ja ||
      config.description.en,
    sort: config.sort,
    title:
      config.title[locale] ||
      config.title.ko ||
      config.title.ja ||
      config.title.en,
  }
}

export function getDiscoverySectionHref(theme: DiscoverySectionTheme) {
  return `/discovery/section/${theme}`
}
