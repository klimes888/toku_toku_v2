export type RankingSegmentItem = {
  name: string
  type: 'global' | 'gender' | 'taste' | 'custom'
  label: { en: string; ja: string; ko: string }
  description: string
  is_active: boolean
}

// name 규칙:
//   AI 하드코딩 키 → 그대로 유지 (AI 출력 키와 반드시 일치해야 함)
//   그 외           → {feature_tag_type}__{feature_tag_value} 형식
//
// is_active: true  → AI가 이미 segment_scores에 해당 키를 출력 중 (즉시 사용 가능)
// is_active: false → AI 서비스 확장 후 활성화 예정

export const RANKING_SEGMENT_ITEMS: RankingSegmentItem[] = [

  // ── global ──────────────────────────────────────────────────────────────
  // AI 하드코딩 키이므로 name 그대로 유지
  {
    name: 'global',
    type: 'global',
    label: { en: 'Overall', ja: '総合', ko: '종합' },
    description: 'Overall popularity ranking across all store types',
    is_active: true,
  },

  // ── gender_group (AI 하드코딩 키 → name 유지, 나머지 → gender_group__{value}) ──
  {
    name: 'female_20s',
    type: 'gender',
    label: { en: 'Women in 20s', ja: '20代女性', ko: '20대 여성' },
    description: 'Popular among women in their 20s (mood & drink weighted)',
    is_active: true,
  },
  {
    name: 'male_40s',
    type: 'gender',
    label: { en: 'Men in 40s', ja: '40代男性', ko: '40대 남성' },
    description: 'Popular among men in their 40s (food & value weighted)',
    is_active: true,
  },
  {
    name: 'gender_group__women',
    type: 'gender',
    label: { en: 'Women Friendly', ja: '女性に人気', ko: '여성 선호' },
    description: 'Stores popular among women regardless of age (gender_group.women)',
    is_active: false,
  },
  {
    name: 'gender_group__men',
    type: 'gender',
    label: { en: 'Men Friendly', ja: '男性に人気', ko: '남성 선호' },
    description: 'Stores popular among men regardless of age (gender_group.men)',
    is_active: false,
  },
  {
    name: 'gender_group__mixed',
    type: 'gender',
    label: { en: 'Mixed / Balanced', ja: '男女混合', ko: '성비 균형' },
    description: 'Balanced gender ratio, comfortable for anyone (gender_group.mixed)',
    is_active: false,
  },

  // ── age_group ────────────────────────────────────────────────────────────
  {
    name: 'age_group__early_20s',
    type: 'custom',
    label: { en: '20s (Early)', ja: '20代前半', ko: '20대 초반' },
    description: 'Popular among people in their early 20s (age_group.early_20s)',
    is_active: false,
  },
  {
    name: 'age_group__late_20s',
    type: 'custom',
    label: { en: '20s (Late)', ja: '20代後半', ko: '20대 후반' },
    description: 'Popular among people in their late 20s (age_group.late_20s)',
    is_active: false,
  },
  {
    name: 'age_group__early_30s',
    type: 'custom',
    label: { en: '30s (Early)', ja: '30代前半', ko: '30대 초반' },
    description: 'Popular among people in their early 30s (age_group.early_30s)',
    is_active: false,
  },
  {
    name: 'age_group__late_30s',
    type: 'custom',
    label: { en: '30s (Late)', ja: '30代後半', ko: '30대 후반' },
    description: 'Popular among people in their late 30s (age_group.late_30s)',
    is_active: false,
  },
  {
    name: 'age_group__40s',
    type: 'custom',
    label: { en: '40s', ja: '40代', ko: '40대' },
    description: 'Popular among people in their 40s (age_group.40s)',
    is_active: false,
  },
  {
    name: 'age_group__50s_plus',
    type: 'custom',
    label: { en: '50s and over', ja: '50代以上', ko: '50대 이상' },
    description: 'Popular among people in their 50s and older (age_group.50s_plus)',
    is_active: false,
  },

  // ── companions ───────────────────────────────────────────────────────────
  {
    name: 'party_group',
    type: 'taste',
    label: { en: 'Party / Group', ja: 'グループ・パーティ', ko: '그룹 / 파티' },
    description: 'Best for groups and parties (companions.group)',
    is_active: true,
  },
  {
    name: 'companions__solo',
    type: 'taste',
    label: { en: 'Solo', ja: '一人飲み', ko: '혼자 방문' },
    description: 'Comfortable for solo dining and drinking (companions.solo)',
    is_active: true,
  },
  {
    name: 'companions__couple',
    type: 'taste',
    label: { en: 'Date / Couple', ja: 'デート', ko: '데이트' },
    description: 'Romantic or intimate atmosphere for couples (companions.couple)',
    is_active: true,
  },
  {
    name: 'companions__coworkers',
    type: 'taste',
    label: { en: 'Coworkers', ja: '同僚・会社仲間', ko: '직장 동료' },
    description: 'Great for after-work drinks with colleagues (companions.coworkers)',
    is_active: false,
  },

  // ── purpose ──────────────────────────────────────────────────────────────
  {
    name: 'purpose__travel_friendly',
    type: 'custom',
    label: { en: 'Travel Spot', ja: '旅行者向け', ko: '여행자 추천' },
    description: 'Worth visiting as a travel destination (purpose.travel_friendly)',
    is_active: true,
  },
  {
    name: 'purpose__meet_people',
    type: 'custom',
    label: { en: 'Meet People', ja: '出会い・交流', ko: '사람 만나기' },
    description: 'Good for socializing and meeting new people (purpose.meet_people)',
    is_active: false,
  },
  {
    name: 'purpose__just_talk',
    type: 'custom',
    label: { en: 'Just Talk', ja: '会話重視', ko: '대화 중심' },
    description: 'Good for casual conversation and chatting (purpose.just_talk)',
    is_active: false,
  },
  {
    name: 'purpose__language_practice',
    type: 'custom',
    label: { en: 'Language Practice', ja: '言語練習', ko: '언어 연습' },
    description: 'Good for practicing Japanese or conversation (purpose.language_practice)',
    is_active: false,
  },
  {
    name: 'purpose__opposite_sex_talk',
    type: 'custom',
    label: { en: 'Opposite Sex Talk', ja: '異性交流', ko: '이성 교류' },
    description: 'Good for natural conversation with the opposite sex (purpose.opposite_sex_talk)',
    is_active: false,
  },
  {
    name: 'purpose__drink_alone',
    type: 'taste',
    label: { en: 'Drink Alone', ja: '一人飲み向け', ko: '혼술 전용' },
    description: 'Ideal for drinking alone at the counter (purpose.drink_alone)',
    is_active: false,
  },
  {
    name: 'purpose__exploration',
    type: 'custom',
    label: { en: 'Exploration', ja: '探索', ko: '탐방' },
    description: 'Good for discovering new places and styles (purpose.exploration)',
    is_active: false,
  },
  {
    name: 'purpose__food_exploration',
    type: 'custom',
    label: { en: 'Food Exploration', ja: '食べ歩き', ko: '미식 탐방' },
    description: 'Good for exploring local food and dishes (purpose.food_exploration)',
    is_active: false,
  },

  // ── mood ─────────────────────────────────────────────────────────────────
  {
    name: 'mood__premium',
    type: 'taste',
    label: { en: 'Premium', ja: 'プレミアム', ko: '프리미엄' },
    description: 'High-end experience with premium atmosphere (mood.premium)',
    is_active: true,
  },
  {
    name: 'mood__local',
    type: 'taste',
    label: { en: 'Local Vibe', ja: 'ローカル', ko: '로컬 감성' },
    description: 'Authentic local atmosphere favored by neighborhood regulars (mood.local)',
    is_active: true,
  },
  {
    name: 'mood__hidden',
    type: 'taste',
    label: { en: 'Hidden Gem', ja: '穴場', ko: '숨은 맛집' },
    description: 'Lesser-known but highly rated spots (mood.hidden)',
    is_active: false,
  },
  {
    name: 'mood__lively',
    type: 'taste',
    label: { en: 'Lively', ja: 'にぎやか', ko: '활기찬' },
    description: 'Energetic and lively atmosphere (mood.lively)',
    is_active: false,
  },
  {
    name: 'mood__quiet',
    type: 'taste',
    label: { en: 'Quiet', ja: '静か', ko: '조용한' },
    description: 'Calm and quiet atmosphere for relaxed drinking (mood.quiet)',
    is_active: false,
  },
  {
    name: 'mood__retro',
    type: 'taste',
    label: { en: 'Retro', ja: 'レトロ', ko: '레트로' },
    description: 'Nostalgic retro atmosphere and decor (mood.retro)',
    is_active: false,
  },

  // ── nationality ──────────────────────────────────────────────────────────
  {
    name: 'nationality__korean',
    type: 'custom',
    label: { en: 'Korean Travelers', ja: '韓国人に人気', ko: '한국인 여행자' },
    description: 'Popular among Korean travelers (nationality.korean)',
    is_active: false,
  },
  {
    name: 'nationality__westerner',
    type: 'custom',
    label: { en: 'Foreigner Friendly', ja: '外国人向け', ko: '외국인 친화' },
    description: 'Welcoming and accessible for Western visitors (nationality.westerner)',
    is_active: false,
  },
  {
    name: 'nationality__japanese',
    type: 'custom',
    label: { en: 'Local Japanese', ja: '地元民に人気', ko: '일본 현지인 선호' },
    description: 'Frequented mainly by local Japanese customers (nationality.japanese)',
    is_active: false,
  },

  // ── budget ───────────────────────────────────────────────────────────────
  {
    name: 'budget__reasonable_price',
    type: 'taste',
    label: { en: 'Value for Money', ja: 'コスパ', ko: '가성비' },
    description: 'High satisfaction relative to price (budget.reasonable_price)',
    is_active: true,
  },
  {
    name: 'budget__low_price',
    type: 'taste',
    label: { en: 'Budget Friendly', ja: '低価格', ko: '저렴한' },
    description: 'Affordable stores for budget-conscious visitors (budget.low_price)',
    is_active: false,
  },

  // ── food ─────────────────────────────────────────────────────────────────
  {
    name: 'food__yakitori',
    type: 'taste',
    label: { en: 'Yakitori', ja: '焼き鳥', ko: '야키토리' },
    description: 'Best yakitori spots (food.yakitori)',
    is_active: false,
  },
  {
    name: 'food__seafood',
    type: 'taste',
    label: { en: 'Seafood', ja: '海鮮', ko: '해산물' },
    description: 'Popular for fresh seafood dishes (food.seafood)',
    is_active: false,
  },
  {
    name: 'food__meat',
    type: 'taste',
    label: { en: 'Meat', ja: '肉料理', ko: '고기 요리' },
    description: 'Popular for meat-based dishes (food.meat)',
    is_active: false,
  },
  {
    name: 'food__local_food',
    type: 'taste',
    label: { en: 'Local Cuisine', ja: '郷土料理', ko: '향토 요리' },
    description: 'Known for local and regional specialties (food.local_food)',
    is_active: false,
  },
  {
    name: 'food__small_dishes',
    type: 'taste',
    label: { en: 'Small Dishes', ja: 'おつまみ', ko: '안주 전문' },
    description: 'Great variety of small sharing dishes (food.small_dishes)',
    is_active: false,
  },

  // ── drink ────────────────────────────────────────────────────────────────
  {
    name: 'drink__wine',
    type: 'taste',
    label: { en: 'Wine', ja: 'ワイン', ko: '와인' },
    description: 'Well-regarded wine selection (drink.wine)',
    is_active: false,
  },
  {
    name: 'drink__whiskey',
    type: 'taste',
    label: { en: 'Whiskey', ja: 'ウイスキー', ko: '위스키' },
    description: 'Notable whiskey bar or selection (drink.whiskey)',
    is_active: false,
  },
  {
    name: 'drink__highball',
    type: 'taste',
    label: { en: 'Highball', ja: 'ハイボール', ko: '하이볼' },
    description: 'Famous for highball cocktails (drink.highball)',
    is_active: false,
  },
  {
    name: 'drink__non_alcoholic',
    type: 'taste',
    label: { en: 'Non-Alcoholic', ja: 'ノンアル', ko: '무알코올' },
    description: 'Strong non-alcoholic drink options (drink.non_alcoholic)',
    is_active: false,
  },
]
