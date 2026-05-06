export const FEATURE_TAG_VALUES = {
  drink: [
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
    'travel_friendly',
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
  ],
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
  age_group: ['20s', '30s', '40s', '50s_plus'],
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
