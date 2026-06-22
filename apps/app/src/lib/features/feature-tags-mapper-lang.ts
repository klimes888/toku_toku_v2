import type { AppLocale } from '@/i18n/locales'
import { LocalizedText } from './feature-copy-rules'
import { pickText } from '../store-detail-matching-mapper'

export function featureMatchDescription(
  key: string,
  locale: AppLocale,
  label: LocalizedText,
): LocalizedText {
  const [type, value] = key.toLowerCase().split(':', 2)
  const labelText = pickText(locale, label) || value || key

  if (type === 'mood') {
    if (value === 'hidden') {
      return {
        ko: `${labelText}이에요.`,
        ja: `${labelText}`,
        en: `${labelText}`,
      }
    }
    return {
      ko: `${labelText} 분위기에요.`,
      ja: `${labelText}`,
      en: `${labelText}`,
    }
  }

  if (type === 'purpose') {
    if (value === 'drink_alone') {
      return {
        ko: `${labelText} 해도 어색함이 없는 매장이에요.`,
        ja: `${labelText}の目的に合う流れです。`,
        en: `Feels aligned with ${labelText} plans.`,
      }
    }
    return {
      ko: `${labelText} 목적과 어울리는 흐름이에요.`,
      ja: `${labelText}の目的に合う流れです。`,
      en: `Feels aligned with ${labelText} plans.`,
    }
  }

  if (type === 'drink') {
    return {
      ko: `${labelText} 음료와 잘 맞아요.`,
      ja: `${labelText}の好みにつながる構成です。`,
      en: `A menu flow that fits ${labelText} tastes.`,
    }
  }

  if (type === 'food') {
    return {
      ko: `${labelText} 메뉴 취향과 잘 맞아요.`,
      ja: `${labelText}の料理が好みに合います。`,
      en: `${labelText} dishes match your preference well.`,
    }
  }

  if (type === 'store_type') {
    return {
      ko: `${labelText} 계열의 매장과 잘 매칭이되요.`,
      ja: `${labelText}系の店の空気感と相性がいいです。`,
      en: `A good fit for a ${labelText} style of place.`,
    }
  }

  if (type === 'budget') {
    if (value === 'low_price') {
      return {
        ko: `${labelText} 가격으로 부담 없는 매장이에요`,
        ja: `${labelText}`,
        en: `${labelText}`,
      }
    }
    if (value === 'reasonable_price') {
      return {
        ko: `${labelText} 가격으로 즐길 수 있는 매장이에요`,
        ja: `${labelText}`,
        en: `${labelText}`,
      }
    }
    return {
      ko: `${labelText} 기준으로 부담이 적은 편이에요.`,
      ja: `${labelText}基準で無理が少ないです。`,
      en: `A comfortable fit for a ${labelText} budget.`,
    }
  }

  if (type === 'companions') {
    if (value === 'solo') {
      return {
        ko: `${labelText}가기 좋은 매장이에요.`,
        ja: `一人で行きやすいお店です。`,
        en: `A good place to visit solo.`,
      }
    }

    if (value === 'couple') {
      return {
        ko: `${labelText}과 함께하기 좋은 매장이에요.`,
        ja: `カップルで行きやすいお店です。`,
        en: `A good place for couples.`,
      }
    }

    if (['friends', 'coworkers', 'family'].includes(value || '')) {
      return {
        ko: `${labelText}들과 함께가기 좋은 매장이에요.`,
        ja: `友人や同僚、家族と一緒に行きやすいお店です。`,
        en: `A good place to go with friends, coworkers, or family.`,
      }
    }

    if (value === 'group') {
      return {
        ko: `${labelText}으로 가기 좋은 매장이에요.`,
        ja: `グループで行きやすいお店です。`,
        en: `A good place for groups.`,
      }
    }
    return {
      ko: `${labelText}과 함께하기 좋은 구성이에요.`,
      ja: `${labelText}と一緒に行きやすい構成です。`,
      en: `Looks good for going with ${labelText}.`,
    }
  }

  return {
    ko: `${labelText} 취향과 연결된 포인트예요.`,
    ja: `${labelText}の好みに結びつくポイントです。`,
    en: `A point connected to ${labelText} preference.`,
  }
}
