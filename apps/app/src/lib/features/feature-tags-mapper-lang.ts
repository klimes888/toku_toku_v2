import type { AppLocale } from '@/i18n/locales'
import { LocalizedText } from './feature-copy-rules'
import { pickText } from '../store-detail-matching-mapper'

function formatLabel(
  key: string,
  locale: AppLocale,
  label: LocalizedText,
): string {
  const [, value] = key.toLowerCase().split(':', 2)
  return pickText(locale, label) || value || key
}

function withKoreanParticle(
  text: string,
  withBatchim: string,
  withoutBatchim: string,
): string {
  const lastChar = text.trim().charCodeAt(text.trim().length - 1)
  if (Number.isNaN(lastChar) || lastChar < 0xac00 || lastChar > 0xd7a3)
    return `${text}${withoutBatchim}`
  const hasBatchim = (lastChar - 0xac00) % 28 !== 0
  return `${text}${hasBatchim ? withBatchim : withoutBatchim}`
}

export function featureMatchDescription(
  key: string,
  locale: AppLocale,
  label: LocalizedText,
): LocalizedText | undefined {
  const [type, value] = key.toLowerCase().split(':', 2)
  const labelText = formatLabel(key, locale, label)
  const koSubject = withKoreanParticle(labelText, '이', '가')
  const koObject = withKoreanParticle(labelText, '을', '를')
  const koWith = withKoreanParticle(labelText, '과', '와')

  if (type === 'mood') {
    if (value === 'hidden') {
      return {
        ko: `${koSubject} 있는 숨은 로컬 무드예요.`,
        ja: `${labelText}感のある、少し覚えておきたくなる雰囲気です。`,
        en: `A low-key ${labelText.toLowerCase()} feel that makes it worth keeping on your list.`,
      }
    }

    if (value === 'local') {
      return {
        ko: `${labelText}을 느끼기 좋은 분위기예요.`,
        ja: `${labelText}を感じたい日に合う雰囲気です。`,
        en: `A good fit when you want that ${labelText.toLowerCase()} feel.`,
      }
    }

    if (value === 'premium') {
      return {
        ko: `${koSubject} 느껴져서 조금 더 신경 쓴 날에도 좋아요.`,
        ja: `${labelText}があり、少しきちんと選びたい日にも合います。`,
        en: `It has a more ${labelText.toLowerCase()} feel for nights when the mood matters.`,
      }
    }

    if (value === 'romantic') {
      return {
        ko: `${koSubject} 느껴져 둘이서 천천히 머물기 좋아요.`,
        ja: `${labelText}な空気感で、二人でゆっくり過ごしたい日に合います。`,
        en: `A ${labelText.toLowerCase()} mood that works well for an easy two-person night.`,
      }
    }

    if (value === 'quiet') {
      return {
        ko: `${koSubject} 있어서 차분히 한잔하기 좋아요.`,
        ja: `${labelText}雰囲気で、落ち着いて一杯やりたい日に合います。`,
        en: `A ${labelText.toLowerCase()} mood for settling in over a drink.`,
      }
    }

    if (value === 'lively') {
      return {
        ko: `${koSubject} 있어서 대화가 자연스럽게 이어지기 좋아요.`,
        ja: `${labelText}空気感で、会話も自然と弾みやすいです。`,
        en: `A ${labelText.toLowerCase()} setting where conversation can flow naturally.`,
      }
    }

    if (value === 'cozy') {
      return {
        ko: `${koSubject} 있어서 괜히 오래 앉아 있고 싶은 무드예요.`,
        ja: `${labelText}雰囲気で、つい長居したくなるタイプです。`,
        en: `A ${labelText.toLowerCase()} vibe that makes it easy to stay a little longer.`,
      }
    }

    if (value === 'casual') {
      return {
        ko: `${koSubject} 있어서 부담 없이 들르기 좋아요.`,
        ja: `${labelText}で、肩肘張らずに寄りやすい雰囲気です。`,
        en: `A ${labelText.toLowerCase()} feel that keeps things easy and low-pressure.`,
      }
    }

    return {
      ko: `${labelText} 무드가 잘 맞는 곳이에요.`,
      ja: `${labelText}な雰囲気が好みに合いそうです。`,
      en: `The mood lines up well with a ${labelText.toLowerCase()} preference.`,
    }
  }

  if (type === 'purpose') {
    if (value === 'drink_alone') {
      return {
        ko: `혼자 가도 어색함이 덜한, ${labelText}하기 좋은 흐름이에요.`,
        ja: `一人でも入りやすく、${labelText}にちょうどいい流れです。`,
        en: `Easy to visit alone when ${labelText.toLowerCase()} is the plan.`,
      }
    }

    if (value === 'travel_friendly') {
      return {
        ko: `여행 중에도 고르기 쉬운, ${labelText}에 잘 맞는 곳이에요.`,
        ja: `旅先でも選びやすく、${labelText}に合う一軒です。`,
        en: `An easy pick for ${labelText.toLowerCase()} plans.`,
      }
    }

    if (value === 'just_talk') {
      return {
        ko: `가볍게 앉아 ${koObject} 이어가기 좋은 분위기예요.`,
        ja: `${labelText}しながら、気軽に一杯やりやすい雰囲気です。`,
        en: `A relaxed fit for ${labelText.toLowerCase()} over drinks.`,
      }
    }

    if (value === 'language_practice') {
      return {
        ko: `직원이나 현지 손님과 ${koObject} 해보기 좋은 분위기예요.`,
        ja: `スタッフや地元のお客さんと${labelText}を楽しみやすい雰囲気です。`,
        en: `A comfortable setting for ${labelText.toLowerCase()} with staff or local guests.`,
      }
    }

    if (value === 'exploration') {
      return {
        ko: `새로운 곳을 찾아보는 ${labelText} 무드와 잘 맞아요.`,
        ja: `新しい店を開拓したい、${labelText}気分に合いそうです。`,
        en: `A good match for ${labelText.toLowerCase()} mode.`,
      }
    }

    if (value === 'food_exploration') {
      return {
        ko: `대표 메뉴와 지역 음식을 찾아보는 ${labelText}에 잘 맞아요.`,
        ja: `看板料理やご当地グルメを楽しみたい${labelText}に合います。`,
        en: `A good match for ${labelText.toLowerCase()} through signature and local dishes.`,
      }
    }

    if (value === 'meet_people' || value === 'opposite_sex_talk') {
      return {
        ko: `처음 만나는 자리에서도 대화를 풀기 좋은 ${labelText} 무드예요.`,
        ja: `初対面でも会話を始めやすい、${labelText}向きの雰囲気です。`,
        en: `A social setting that can work well for ${labelText.toLowerCase()}.`,
      }
    }

    return {
      ko: `${labelText} 목적과 자연스럽게 맞는 흐름이에요.`,
      ja: `${labelText}の目的に自然となじむ流れです。`,
      en: `A natural fit for ${labelText.toLowerCase()} plans.`,
    }
  }

  if (type === 'drink') {
    if (value === 'beer') {
      return {
        ko: `${labelText} 한 잔으로 시작하기 좋은 메뉴 구성이에요.`,
        ja: `${labelText}でまず一杯、という始め方がしっくり来る構成です。`,
        en: `A lineup that makes starting with ${labelText.toLowerCase()} feel right.`,
      }
    }

    if (value === 'highball') {
      return {
        ko: `${labelText}로 가볍게 시작하기 좋은 분위기예요.`,
        ja: `${labelText}で軽く飲み始めたい日に合います。`,
        en: `A good fit for starting light with a ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'rice_wine') {
      return {
        ko: `${labelText}를 천천히 곁들이기 좋은 안주 흐름이에요.`,
        ja: `${labelText}をゆっくり合わせたくなる料理の流れです。`,
        en: `A menu flow that pairs nicely with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'wine') {
      return {
        ko: `${labelText} 한 잔과 함께 천천히 머물기 좋아요.`,
        ja: `${labelText}片手に、ゆっくり過ごしたい日に合います。`,
        en: `A nice match for lingering with a glass of ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'non_alcoholic') {
      return {
        ko: `${labelText} 선택지도 있어 술을 많이 마시지 않아도 편해요.`,
        ja: `${labelText}の選択肢もあり、お酒控えめでも使いやすいです。`,
        en: `Works even when you want ${labelText.toLowerCase()} options.`,
      }
    }

    if (['sour', 'fruit_liqueur'].includes(value || '')) {
      return {
        ko: `${labelText}처럼 가볍게 마시기 좋은 선택지가 보여요.`,
        ja: `${labelText}のように、軽く飲みやすい選択肢が見えます。`,
        en: `Looks good for lighter drinks like ${labelText.toLowerCase()}.`,
      }
    }

    return {
      ko: `${labelText} 취향이라면 한 번 체크해볼 만해요.`,
      ja: `${labelText}が好きなら、チェックしておきたい構成です。`,
      en: `Worth a look if ${labelText.toLowerCase()} is your thing.`,
    }
  }

  if (type === 'food') {
    if (value === 'yakitori') {
      return {
        ko: `${labelText}부터 시작해보기 좋은 구성이에요.`,
        ja: `${labelText}から始めたくなる内容です。`,
        en: `A good place to start with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'sashimi') {
      return {
        ko: `${labelText}를 안주로 깔끔하게 마시기 좋아요.`,
        ja: `${labelText}をつまみに、すっきり飲みたい日に合います。`,
        en: `A clean fit for drinks with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'seafood') {
      return {
        ko: `${labelText} 쪽 메뉴를 보고 고르기 좋은 곳이에요.`,
        ja: `${labelText}系の料理を目当てに選びやすいお店です。`,
        en: `A good pick when ${labelText.toLowerCase()} is what you are after.`,
      }
    }

    if (value === 'ramen') {
      return {
        ko: `마지막에 ${koObject} 더해 마무리하기 좋은 흐름이에요.`,
        ja: `最後に${labelText}で締める流れも作りやすいです。`,
        en: `Easy to finish the night with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'fried_food') {
      return {
        ko: `${labelText}에 한 잔 곁들이기 좋은 메뉴 흐름이에요.`,
        ja: `${labelText}をつまみに一杯やりやすい構成です。`,
        en: `A snackable fit for drinks with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'local_food') {
      return {
        ko: `${labelText}를 먹어보고 싶은 날 잘 맞아요.`,
        ja: `${labelText}を味わいたい日に合います。`,
        en: `A good match when you want to try ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'small_dishes') {
      return {
        ko: `${labelText}로 가볍게 시작하기 좋아요.`,
        ja: `${labelText}で軽く始めやすいです。`,
        en: `Easy to start light with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'dining_focused') {
      return {
        ko: `술만이 아니라 식사까지 제대로 즐기고 싶은 ${labelText} 취향에 잘 맞아요.`,
        ja: `お酒だけでなく、食事もしっかり楽しみたい${labelText}派に合います。`,
        en: `A strong fit when ${labelText.toLowerCase()} matters as much as the drinks.`,
      }
    }

    if (value === 'signature_dish') {
      return {
        ko: `${labelText}가 뚜렷해 이 가게만의 메뉴를 찾아가는 재미가 있어요.`,
        ja: `${labelText}がはっきりしていて、その店ならではの一品を目当てに選べます。`,
        en: `A clear ${labelText.toLowerCase()} gives you a reason to visit for something distinctive.`,
      }
    }

    return {
      ko: `${labelText} 메뉴 취향과 잘 맞는 포인트예요.`,
      ja: `${labelText}の料理が好きな人に合いそうです。`,
      en: `A good fit for ${labelText.toLowerCase()} preferences.`,
    }
  }

  if (type === 'store_type') {
    if (value === 'yatai') {
      return {
        ko: `${labelText} 특유의 가볍고 가까운 분위기를 느끼기 좋아요.`,
        ja: `${labelText}らしい、近い距離感の一杯を楽しみやすいです。`,
        en: `Good for that close, casual ${labelText.toLowerCase()} feeling.`,
      }
    }

    if (value === 'tachinomi') {
      return {
        ko: `${labelText}처럼 짧고 가볍게 들르기 좋은 타입이에요.`,
        ja: `${labelText}のように、短く気軽に寄りやすいタイプです。`,
        en: `A quick, casual fit for a ${labelText.toLowerCase()} style stop.`,
      }
    }

    if (value === 'bar') {
      return {
        ko: `${labelText} 감성으로 술 한 잔에 집중하기 좋아요.`,
        ja: `${labelText}らしく、一杯をゆっくり楽しみたい日に合います。`,
        en: `A ${labelText.toLowerCase()}-style pick for focusing on the drink.`,
      }
    }

    if (value === 'izakaya') {
      return {
        ko: `${labelText}답게 안주와 술을 편하게 맞춰가기 좋아요.`,
        ja: `${labelText}らしく、料理とお酒を気軽に合わせやすいです。`,
        en: `A classic ${labelText.toLowerCase()} fit for pairing food and drinks casually.`,
      }
    }

    if (value === 'counter_main') {
      return {
        ko: `${labelText}이라 혼자 앉기 편하고 직원과도 자연스럽게 대화하기 좋아요.`,
        ja: `${labelText}で、一人でも座りやすくスタッフとも自然に話しやすいです。`,
        en: `A ${labelText.toLowerCase()} layout that works well for solo visits and casual staff conversation.`,
      }
    }

    return {
      ko: `${labelText} 스타일의 매장을 찾는다면 잘 맞을 수 있어요.`,
      ja: `${labelText}系のお店を探している人に合いそうです。`,
      en: `A good fit if you are looking for a ${labelText.toLowerCase()} style of place.`,
    }
  }

  if (type === 'budget') {
    if (value === 'low_price') {
      return {
        ko: `${labelText} 편이라 부담 없이 고르기 좋아요.`,
        ja: `${labelText}で、気軽に選びやすいです。`,
        en: `Easy to choose when you want something ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'reasonable_price') {
      return {
        ko: `${labelText}대로 즐기기 좋아서 데일리 술집 느낌이 있어요.`,
        ja: `${labelText}に楽しみやすく、普段使いにも向いています。`,
        en: `Reasonably priced enough to feel like an easy everyday pick.`,
      }
    }

    return {
      ko: `${labelText} 기준으로 부담이 크지 않은 편이에요.`,
      ja: `${labelText}基準で、無理なく選びやすいです。`,
      en: `A comfortable fit for a ${labelText.toLowerCase()} budget.`,
    }
  }

  if (type === 'companions') {
    if (value === 'solo') {
      return {
        ko: `${labelText} 가도 어색함이 덜한 매장이에요.`,
        ja: `${labelText}でも入りやすいお店です。`,
        en: `A comfortable place to visit ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'couple') {
      return {
        ko: `${koWith} 둘이서 천천히 머물기 좋아요.`,
        ja: `${labelText}でゆっくり過ごしやすいお店です。`,
        en: `A good place for ${labelText.toLowerCase()} to settle in together.`,
      }
    }

    if (value === 'friends') {
      return {
        ko: `${labelText}들과 가볍게 분위기 타기 좋아요.`,
        ja: `${labelText}と気軽に盛り上がりやすいお店です。`,
        en: `A relaxed pick for going out with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'coworkers') {
      return {
        ko: `${labelText}들과 퇴근 후 한잔하기 좋은 흐름이에요.`,
        ja: `${labelText}と仕事帰りに一杯やりやすい雰囲気です。`,
        en: `A good fit for after-work drinks with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'family') {
      return {
        ko: `${labelText}과 편하게 식사하기 좋은 매장이에요.`,
        ja: `${labelText}でも落ち着いて食事しやすいお店です。`,
        en: `A comfortable choice for eating out with ${labelText.toLowerCase()}.`,
      }
    }

    if (value === 'group') {
      return {
        ko: `${labelText}으로 모이기 좋은 구성과 분위기예요.`,
        ja: `${labelText}で集まりやすい構成と雰囲気です。`,
        en: `A practical fit for ${labelText.toLowerCase()} plans.`,
      }
    }

    return {
      ko: `${labelText}과 함께 가기 좋은 포인트가 있어요.`,
      ja: `${labelText}と一緒に行きやすいポイントがあります。`,
      en: `Looks good for visiting with ${labelText.toLowerCase()}.`,
    }
  }

  if (type === 'age_group') {
    const ageDescriptions: Record<string, LocalizedText> = {
      early_20s: {
        ko: '가볍게 탐색하고 분위기를 즐기기 좋은, 20대 초반 취향과 잘 맞는 무드예요.',
        ja: '気軽に開拓して雰囲気を楽しみたい20代前半に合いやすいです。',
        en: 'A light, easygoing vibe that can fit an early-20s night out.',
      },
      late_20s: {
        ko: '가볍지만 너무 가볍지만은 않은, 20대 후반이 편하게 고르기 좋은 분위기예요.',
        ja: '気軽さはありつつ軽すぎない、20代後半にも選びやすい雰囲気です。',
        en: 'Easygoing without feeling too casual—a good fit for a late-20s crowd.',
      },
      early_30s: {
        ko: '편안함과 안정감을 같이 보는 30대 초반 취향에도 잘 맞을 만해요.',
        ja: '居心地と安定感のどちらも大事にしたい30代前半にもなじみやすいです。',
        en: 'A comfortable, reliable-feeling pick for an early-30s crowd.',
      },
      late_30s: {
        ko: '천천히 먹고 마실 수 있는 무드를 선호하는 30대 후반에게도 잘 맞아요.',
        ja: 'ゆっくり食べて飲める空気感を好む30代後半にも合いやすいです。',
        en: 'A good fit for late-30s diners who prefer a slower, more settled pace.',
      },
      '40s': {
        ko: '차분한 식사와 술자리를 함께 즐기고 싶은 40대 취향에도 잘 맞아요.',
        ja: '落ち着いた食事と一杯を両方楽しみたい40代にも合います。',
        en: 'A balanced fit for diners in their 40s who value both food and a calm drink setting.',
      },
      '50s_plus': {
        ko: '복잡하지 않고 편안하게 식사하기 좋은 50대 이상 취향에도 맞아요.',
        ja: '複雑すぎず落ち着いて食事しやすい、50代以上にも選びやすい雰囲気です。',
        en: 'A calm, approachable fit for diners in their 50s and above.',
      },
    }

    return (
      ageDescriptions[value || ''] ?? {
        ko: `${labelText} 취향에도 자연스럽게 맞을 만한 분위기예요.`,
        ja: `${labelText}の好みにもなじみやすい雰囲気です。`,
        en: `A vibe that can feel natural for the ${labelText.toLowerCase()} crowd.`,
      }
    )
  }

  if (type === 'gender_group') {
    if (value === 'women') {
      return {
        ko: '여성 손님 비중이 높은 편이라, 분위기나 이용 흐름이 비교적 편하게 느껴질 수 있어요.',
        ja: '女性客が多めの傾向があり、雰囲気や使いやすさも比較的なじみやすいです。',
        en: 'A women-leaning crowd, which can make the atmosphere feel more approachable.',
      }
    }

    if (value === 'men') {
      return {
        ko: '남성 손님 비중이 높은 편이라, 편하게 마시는 술자리 무드와 잘 맞아요.',
        ja: '男性客が多めの傾向があり、気軽に飲む場の空気感に合いやすいです。',
        en: 'A men-leaning crowd with a straightforward, casual drinking feel.',
      }
    }

    if (value === 'mixed') {
      return {
        ko: '성비가 한쪽으로 크게 치우치지 않아 누구와 가도 부담이 덜한 분위기예요.',
        ja: '男女のバランスが取りやすく、誰と行っても使いやすい雰囲気です。',
        en: 'A balanced crowd that can feel easy to choose for different kinds of groups.',
      }
    }

    return {
      ko: `${labelText} 방문 흐름과 잘 맞는 분위기예요.`,
      ja: `${labelText}の利用シーンにも合いやすい雰囲気です。`,
      en: `A setting that can fit a ${labelText.toLowerCase()} crowd.`,
    }
  }

  if (type === 'nationality') {
    if (value === 'japanese') {
      return {
        ko: '일본 현지 손님이 자주 찾는 가게에요.',
        ja: '国内のお客様がよく訪れるお店です。',
        en: 'A Japanese-guest leaning spot',
      }
    }

    if (value === 'korean') {
      return {
        ko: '한국인 여행객도 고르기 쉬운 포인트가 있어, 처음 방문해도 부담이 덜해요.',
        ja: '韓国人のお客様がよく訪れるお店です。',
        en: 'It is a store frequented by Korean customers.',
      }
    }

    if (
      value === 'chinese' ||
      value === 'taiwanese' ||
      value === 'southeast_asian'
    ) {
      return {
        ko: `${labelText}도 관광객이 많이 찾는 가게입니다.`,
        ja: `${labelText}観光客に人気のある店です。`,
        en: `It is a store that many ${labelText.toLowerCase()} tourists visit.`,
      }
    }

    if (value === 'westerner') {
      return {
        ko: '서양권 여행객도 고르기 쉬운 분위기라, 언어나 메뉴 선택 부담이 비교적 덜할 수 있어요.',
        ja: '欧米圏の旅行者にも選びやすい雰囲気で、言語やメニュー選びの不安も比較的少なめです。',
        en: 'Approachable for Western visitors, with a relatively easygoing feel for travelers.',
      }
    }

    return {
      ko: `${labelText} 방문객도 고르기 쉬운 포인트가 있어요.`,
      ja: `${labelText}にも選びやすいポイントがあります。`,
      en: `Has points that can make it approachable for ${labelText.toLowerCase()} visitors.`,
    }
  }

  if (type === 'accessibility') {
    if (value === 'solo_friendly') {
      return {
        ko: '혼자 방문해도 어색함이 덜하고 편하게 머물기 좋은 곳이에요.',
        ja: '一人でも入りやすく、気兼ねなく過ごしやすいお店です。',
        en: 'Easy to visit alone and comfortable to settle into without feeling out of place.',
      }
    }

    if (value === 'foreigner_friendly') {
      return {
        ko: '외국인 여행객도 주문과 이용에 부담이 덜한 편이에요.',
        ja: '外国人旅行者でも注文や利用のハードルが比較的低いお店です。',
        en: 'Relatively approachable for international visitors when ordering and using the venue.',
      }
    }

    return {
      ko: `${labelText} 조건을 중요하게 보는 사람에게 잘 맞아요.`,
      ja: `${labelText}を重視する人に合いやすいお店です。`,
      en: `A good fit when ${labelText.toLowerCase()} matters to you.`,
    }
  }
}
