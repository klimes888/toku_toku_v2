import type { AppLocale } from '@/i18n/locales'

export type FeatureTagEntry = {
  ja: string
  en: string
  ko: string
}

export const feature_tags = {
  'drink:beer': { ja: 'ビール', en: 'Beer', ko: '맥주' },
  'drink:wine': { ja: 'ワイン', en: 'Wine', ko: '와인' },
  'drink:rice_wine': { ja: '日本酒', en: 'Sake', ko: '사케' },
  'drink:fruit_fermented': { ja: '果実酒', en: 'Fruit Wine', ko: '과실주' },
  'drink:whiskey': { ja: 'ウイスキー', en: 'Whiskey', ko: '위스키' },
  'drink:vodka': { ja: 'ウォッカ', en: 'Vodka', ko: '보드카' },
  'drink:gin': { ja: 'ジン', en: 'Gin', ko: '진' },
  'drink:rum': { ja: 'ラム', en: 'Rum', ko: '럼' },
  'drink:tequila': { ja: 'テキーラ', en: 'Tequila', ko: '데킬라' },
  'drink:mezcal': { ja: 'メスカル', en: 'Mezcal', ko: '메스칼' },
  'drink:brandy': { ja: 'ブランデー', en: 'Brandy', ko: '브랜디' },
  'drink:asian_spirits': {
    ja: '焼酎・蒸留酒',
    en: 'Asian Spirits',
    ko: '소주・증류주',
  },
  'drink:fruit_liqueur': {
    ja: '果実リキュール',
    en: 'Fruit Liqueur',
    ko: '과일 리큐어',
  },
  'drink:herbal_liqueur': {
    ja: '薬草リキュール',
    en: 'Herbal Liqueur',
    ko: '허브 리큐어',
  },
  'drink:cream_liqueur': {
    ja: 'クリームリキュール',
    en: 'Cream Liqueur',
    ko: '크림 리큐어',
  },
  'drink:nut_liqueur': {
    ja: 'ナッツリキュール',
    en: 'Nut Liqueur',
    ko: '너트 리큐어',
  },
  'drink:coffee_liqueur': {
    ja: 'コーヒーリキュール',
    en: 'Coffee Liqueur',
    ko: '커피 리큐어',
  },
  'drink:highball': { ja: 'ハイボール', en: 'Highball', ko: '하이볼' },
  'drink:sour': { ja: 'サワー', en: 'Sour', ko: '사워' },
  'drink:classic': {
    ja: 'クラシックカクテル',
    en: 'Classic Cocktail',
    ko: '클래식 칵테일',
  },
  'drink:tropical': {
    ja: 'トロピカルカクテル',
    en: 'Tropical Cocktail',
    ko: '트로피컬 칵테일',
  },
  'drink:agave_based': {
    ja: 'アガベスピリッツ',
    en: 'Agave Spirits',
    ko: '아가베 스피릿',
  },
  'drink:non_alcoholic': {
    ja: 'ノンアルコール',
    en: 'Non-Alcoholic',
    ko: '논알코올',
  },

  'purpose:drink_alone': { ja: '一人で飲む', en: 'Solo Drinking', ko: '혼술' },
  'purpose:opposite_sex_talk': {
    ja: '出会い・合コン',
    en: 'Dating & Mixer',
    ko: '미팅·소개팅',
  },
  'purpose:just_talk': { ja: 'おしゃべり', en: 'Chatting', ko: '수다·대화' },
  'purpose:meet_people': {
    ja: '新しい出会い',
    en: 'Socializing',
    ko: '새로운 만남',
  },
  'purpose:travel_friendly': {
    ja: '旅行中におすすめ',
    en: 'Traveler Friendly',
    ko: '여행 중 방문',
  },
  'purpose:dining_together': {
    ja: 'みんなで食事',
    en: 'Group Dining',
    ko: '함께 식사',
  },
  'purpose:dining_family': {
    ja: '家族で食事',
    en: 'Family Dining',
    ko: '가족 식사',
  },
  'purpose:exploration': {
    ja: 'お店開拓',
    en: 'Foodie Exploration',
    ko: '맛집 탐방',
  },

  'store_type:tachinomi': {
    ja: '立ち飲み',
    en: 'Standing Bar',
    ko: '스탠딩바',
  },
  'store_type:snack_bar': {
    ja: 'スナック',
    en: 'Japanese Snack Bar',
    ko: '스낵바',
  },
  'store_type:yakitori': { ja: '焼き鳥', en: 'Yakitori', ko: '야키토리' },
  'store_type:izakaya': { ja: '居酒屋', en: 'Izakaya', ko: '이자카야' },
  'store_type:bar': { ja: 'バー', en: 'Bar', ko: '바' },
  'store_type:restaurant': {
    ja: 'レストラン',
    en: 'Restaurant',
    ko: '레스토랑',
  },
  'store_type:ramen': { ja: 'ラーメン', en: 'Ramen', ko: '라멘' },
  'store_type:yatai': { ja: '屋台', en: 'Yatai (Food Stall)', ko: '포장마차' },

  'mood:quiet': { ja: '落ち着いた', en: 'Quiet', ko: '조용한' },
  'mood:lively': { ja: '賑やかな', en: 'Lively', ko: '활기찬' },
  'mood:cozy': { ja: 'アットホーム', en: 'Cozy', ko: '아늑한' },
  'mood:romantic': { ja: 'ロマンチック', en: 'Romantic', ko: '로맨틱한' },
  'mood:local': { ja: 'ローカル感', en: 'Local Vibe', ko: '로컬 감성' },
  'mood:casual': { ja: 'カジュアル', en: 'Casual', ko: '캐주얼한' },
  'mood:premium': { ja: '高級感', en: 'Premium', ko: '고급스러운' },
  'mood:retro': { ja: 'レトロ', en: 'Retro', ko: '레트로' },
  'mood:hidden': { ja: '隠れ家', en: 'Hidden Gem', ko: '숨은 맛집' },

  'age_group:early_20s': { ja: '20代前半', en: 'Early 20s', ko: '20대 초반' },
  'age_group:mid_20s': { ja: '20代半ば', en: 'Mid 20s', ko: '20대 중반' },
  'age_group:late_20s': { ja: '20代後半', en: 'Late 20s', ko: '20대 후반' },
  'age_group:early_30s': { ja: '30代前半', en: 'Early 30s', ko: '30대 초반' },
  'age_group:mid_30s': { ja: '30代半ば', en: 'Mid 30s', ko: '30대 중반' },
  'age_group:late_30s': { ja: '30代後半', en: 'Late 30s', ko: '30대 후반' },
  'age_group:early_40s': { ja: '40代前半', en: 'Early 40s', ko: '40대 초반' },
  'age_group:mid_40s': { ja: '40代半ば', en: 'Mid 40s', ko: '40대 중반' },
  'age_group:late_40s': { ja: '40代後半', en: 'Late 40s', ko: '40대 후반' },
  'age_group:50s_plus': { ja: '50代以上', en: '50s & Above', ko: '50대 이상' },

  'budget:low_price': { ja: '格安', en: 'Budget-Friendly', ko: '가성비 좋은' },
  'budget:reasonable_price': {
    ja: 'コスパ良し',
    en: 'Reasonable',
    ko: '합리적인 가격',
  },

  'nationality:japanese': {
    ja: '日本人客',
    en: 'Japanese Guests',
    ko: '일본인 손님',
  },
  'nationality:korean': {
    ja: '韓国人客',
    en: 'Korean Visitors',
    ko: '한국인 여행객',
  },
  'nationality:chinese': {
    ja: '中国人客',
    en: 'Chinese Visitors',
    ko: '중국인 여행객',
  },
  'nationality:taiwanese': {
    ja: '台湾人客',
    en: 'Taiwanese Visitors',
    ko: '대만인 여행객',
  },
  'nationality:southeast_asian': {
    ja: '東南アジア圏の客層',
    en: 'Southeast Asian Visitors',
    ko: '동남아시아권 여행객',
  },
  'nationality:westerner': {
    ja: '欧米圏の客層',
    en: 'Western Visitors',
    ko: '서양권 여행객',
  },

  'gender_group:women': {
    ja: '女性が多め',
    en: 'Women-Leaning',
    ko: '여성 비중 높음',
  },
  'gender_group:men': {
    ja: '男性が多め',
    en: 'Men-Leaning',
    ko: '남성 비중 높음',
  },
  'gender_group:mixed': {
    ja: '男女バランス型',
    en: 'Balanced Crowd',
    ko: '성비 균형',
  },

  'companions:solo': { ja: '一人', en: 'Solo', ko: '혼자' },
  'companions:couple': { ja: 'カップル', en: 'Couples', ko: '연인' },
  'companions:friends': { ja: '友人', en: 'Friends', ko: '친구' },
  'companions:coworkers': { ja: '同僚', en: 'Coworkers', ko: '동료' },
  'companions:family': { ja: '家族', en: 'Family', ko: '가족' },
  'companions:group': { ja: '団体・グループ', en: 'Groups', ko: '단체' },

  'food:yakitori': {
    ja: '焼き鳥・串焼き',
    en: 'Yakitori & Skewers',
    ko: '꼬치구이',
  },
  'food:seafood': { ja: '魚介料理', en: 'Seafood', ko: '해산물 요리' },
  'food:sashimi': { ja: '刺身', en: 'Sashimi', ko: '숙성회·사시미' },
  'food:oden': { ja: 'おでん', en: 'Oden', ko: '오뎅' },
  'food:ramen': { ja: 'ラーメン', en: 'Ramen', ko: '라멘' },
  'food:meat': { ja: '肉料理', en: 'Meat Dishes', ko: '고기 요리' },
  'food:fried_food': { ja: '揚げ物', en: 'Fried Food', ko: '튀김 요리' },
  'food:vegetable': { ja: '野菜料理', en: 'Vegetable Dishes', ko: '야채 안주' },
  'food:local_food': {
    ja: 'ご当地グルメ',
    en: 'Local Specialty',
    ko: '로컬 특산 요리',
  },
  'food:small_dishes': {
    ja: 'スピードメニュー',
    en: 'Small Dishes',
    ko: '가벼운 안주',
  },
  'food:meal': { ja: 'ご飯もの', en: 'Main Meals', ko: '식사 메뉴' },
} satisfies Record<string, FeatureTagEntry>

export type FeatureTagKey = keyof typeof feature_tags
export type FeatureTagLocale = AppLocale

export function getFeatureTagLabel(
  key: string,
  locale: FeatureTagLocale,
): string {
  const normalizedKey = key.trim().toLowerCase()
  const entry = feature_tags[normalizedKey as FeatureTagKey]
  if (!entry) return key

  return entry[locale] || entry.ko || entry.ja || entry.en || key
}
