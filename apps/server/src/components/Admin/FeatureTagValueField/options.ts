export const FEATURE_TAG_VALUES = {
  drink: [
    // user: 주류를 얼마나 선호하는 | store: 주류가 얼마나 맛있고 인기있는가?
    'beer',
    'wine',
    'rice_wine',
    'fruit_fermented',
    'whiskey',
    'vodka',
    'gin',
    'rum',
    'tequila',
    'mezcal',
    'brandy',
    'asian_spirits',
    'fruit_liqueur',
    'herbal_liqueur',
    'cream_liqueur',
    'nut_liqueur',
    'coffee_liqueur',
    'highball',
    'sour',
    'classic',
    'tropical',
    'agave_based',
    'non_alcoholic',
  ],
  purpose: [
    'drink_alone',
    'opposite_sex_talk',
    'just_talk',
    'meet_people',
    'travel_friendly', // user: 여행에서 만족감을 얻을 수 있는 매장인가 | store: 여행자에게 매력적인 장소인가
    'dining_together',
    'dining_family',
    'exploration',
  ],
  store_type: [
    'tachinomi',
    'snack_bar',
    'yakitori',
    'izakaya',
    'bar',
    'restaurant',
    'ramen',
    'yatai',
  ],ごおgぇ
  mood: [
    'quiet',
    'lively',
    'cozy',
    'romantic',
    'local',
    'casual',
    'premium',
    'retro',
    'hidden',
  ],
  age_group: [
    'early_20s',
    'mid_20s',
    'late_20s',
    'early_30s',
    'mid_30s',
    'late_30s',
    'early_40s',
    'mid_40s',
    'late_40s',
    '50s_plus',
  ],
  budget: [
    'low_price', // user: 무조건 저렴 선호 | store: 저렴한 매장 정도
    'reasonable_price', // user: 가성비 선호  | store: 가성비 매장 정도
  ],
  nationality: [
    'japanese', // user: 일본인 선호 | store: 일본인에게 인기 있거나 많은 정도
    'korean', // user: 한국인 선호  | store: 한국인에게 인기 있거나 많은 정도
    'chinese', // user: 중국인 선호  | store: 중국인에게 인기 있거나 많은 정도
    'taiwanese', // user: 대만인 선호  | store: 대만인에게 인기 있거나 많은 정도
    'southeast_asian', // user: 동남아 선호  | store: 동남아인에게 인기 있거나 많은 정도
    'westerner', // user: 서양인 선호  | store: 서양인에게 인기 있거나 많은 정도
  ],
  gender_group: [
    'women', // user: 여성 많은 매장 선호 | store: 여성이 많은 매장
    'men', // user: 남성 많은 매장 선호 | store: 남성이 많은 매장
    'mixed', // user: 성비 균형 매장 선호 | store: 성비 균형이 적당한 매장
  ],
  companions: [
    // user: 누구와 매장에 가는가 | store: 어떤 그룹이 매장에 많이 오는가
    'solo',
    'couple',
    'friends',
    'coworkers',
    'family',
    'group',
  ],
  food: [
    'yakitori',
    'seafood',
    'sashimi',
    'oden',
    'ramen',
    'meat',
    'fried_food',
    'vegetable',
    'local_food',
    'small_dishes',
    'meal',
  ],
} as const

export type FeatureTagType = keyof typeof FEATURE_TAG_VALUES

export function buildFeatureTagValueOptions(type?: string | null) {
  if (!type || !(type in FEATURE_TAG_VALUES)) {
    return []
  }

  return FEATURE_TAG_VALUES[type as FeatureTagType].map((value) => ({
    label: value,
    value,
  }))
}
