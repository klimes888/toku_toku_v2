type LocalizedLabel = {
  en: string
  ja: string
  ko: string
}

function createLabels(singular: LocalizedLabel, plural: LocalizedLabel) {
  return {
    singular,
    plural,
  }
}

export const COLLECTION_LABELS = {
  access_grants: createLabels(
    { ko: '접근 권한', ja: 'アクセス権限', en: 'Access Grant' },
    { ko: '접근 권한', ja: 'アクセス権限', en: 'Access Grants' },
  ),
  categories: createLabels(
    { ko: '카테고리', ja: 'カテゴリ', en: 'Category' },
    { ko: '카테고리', ja: 'カテゴリ', en: 'Categories' },
  ),
  tags: createLabels(
    { ko: '태그', ja: 'タグ', en: 'Tag' },
    { ko: '태그', ja: 'タグ', en: 'Tags' },
  ),
  feature_stores: createLabels(
    { ko: '매장 피처', ja: '店舗特徴', en: 'Store Feature' },
    { ko: '매장 피처', ja: '店舗特徴', en: 'Store Features' },
  ),
  feature_users: createLabels(
    { ko: '유저 피처', ja: 'ユーザー特徴', en: 'User Feature' },
    { ko: '유저 피처', ja: 'ユーザー特徴', en: 'User Features' },
  ),
  feature_survey_definitions: createLabels(
    { ko: '취향 앙케이트', ja: '嗜好アンケート', en: 'Feature Survey' },
    { ko: '취향 앙케이트', ja: '嗜好アンケート', en: 'Feature Surveys' },
  ),
  feature_survey_questions: createLabels(
    {
      ko: '앙케이트 문항',
      ja: 'アンケート設問',
      en: 'Feature Survey Question',
    },
    {
      ko: '앙케이트 문항',
      ja: 'アンケート設問',
      en: 'Feature Survey Questions',
    },
  ),
  feature_survey_responses: createLabels(
    {
      ko: '앙케이트 응답',
      ja: 'アンケート回答',
      en: 'Feature Survey Response',
    },
    {
      ko: '앙케이트 응답',
      ja: 'アンケート回答',
      en: 'Feature Survey Responses',
    },
  ),
  user_behavior_events: createLabels(
    {
      ko: '유저 행동 이벤트',
      ja: 'ユーザー行動イベント',
      en: 'User Behavior Event',
    },
    {
      ko: '유저 행동 이벤트',
      ja: 'ユーザー行動イベント',
      en: 'User Behavior Events',
    },
  ),
  store_view_events: createLabels(
    { ko: '매장 조회 이벤트', ja: '店舗閲覧イベント', en: 'Store View Event' },
    {
      ko: '매장 조회 이벤트',
      ja: '店舗閲覧イベント',
      en: 'Store View Events',
    },
  ),
  store_view_daily_stats: createLabels(
    { ko: '매장 일일 조회', ja: '店舗日次閲覧', en: 'Store View Daily Stat' },
    { ko: '매장 일일 조회', ja: '店舗日次閲覧', en: 'Store View Daily Stats' },
  ),
  store_view_totals: createLabels(
    { ko: '매장 누적 조회', ja: '店舗累計閲覧', en: 'Store View Total' },
    { ko: '매장 누적 조회', ja: '店舗累計閲覧', en: 'Store View Totals' },
  ),
  feature_tags: createLabels(
    { ko: '피처 태그', ja: '特徴タグ', en: 'Feature Tag' },
    { ko: '피처 태그', ja: '特徴タグ', en: 'Feature Tags' },
  ),
  genres: createLabels(
    { ko: '장르', ja: 'ジャンル', en: 'Genre' },
    { ko: '장르', ja: 'ジャンル', en: 'Genres' },
  ),
  images: createLabels(
    { ko: '이미지', ja: '画像', en: 'Image' },
    { ko: '이미지', ja: '画像', en: 'Images' },
  ),
  ingredients: createLabels(
    { ko: '재료', ja: '材料', en: 'Ingredient' },
    { ko: '재료', ja: '材料', en: 'Ingredients' },
  ),
  'location-categories': createLabels(
    { ko: '지역 카테고리', ja: 'エリアカテゴリ', en: 'Location Category' },
    { ko: '지역 카테고리', ja: 'エリアカテゴリ', en: 'Location Categories' },
  ),
  'menu-groups': createLabels(
    { ko: '메뉴 그룹', ja: 'メニューグループ', en: 'Menu Group' },
    { ko: '메뉴 그룹', ja: 'メニューグループ', en: 'Menu Groups' },
  ),
  menus: createLabels(
    { ko: '메뉴', ja: 'メニュー', en: 'Menu' },
    { ko: '메뉴', ja: 'メニュー', en: 'Menus' },
  ),
  payments: createLabels(
    { ko: '결제 수단', ja: '支払い方法', en: 'Payment Method' },
    { ko: '결제 수단', ja: '支払い方法', en: 'Payment Methods' },
  ),
  permissions: createLabels(
    { ko: '권한', ja: '権限', en: 'Permission' },
    { ko: '권한', ja: '権限', en: 'Permissions' },
  ),
  'popular-times': createLabels(
    { ko: '혼잡 시간', ja: '混雑時間', en: 'Popular Time' },
    { ko: '혼잡 시간', ja: '混雑時間', en: 'Popular Times' },
  ),
  profiles: createLabels(
    { ko: '프로필', ja: 'プロフィール', en: 'Profile' },
    { ko: '프로필', ja: 'プロフィール', en: 'Profiles' },
  ),
  'staff-profiles': createLabels(
    { ko: '직원 프로필', ja: 'スタッフプロフィール', en: 'Staff Profile' },
    { ko: '직원 프로필', ja: 'スタッフプロフィール', en: 'Staff Profiles' },
  ),
  ranking_factors: createLabels(
    { ko: '랭킹 요소', ja: 'ランキング要素', en: 'Ranking Factor' },
    { ko: '랭킹 요소', ja: 'ランキング要素', en: 'Ranking Factors' },
  ),
  ranking_segments: createLabels(
    { ko: '랭킹 세그먼트', ja: 'ランキングセグメント', en: 'Ranking Segment' },
    { ko: '랭킹 세그먼트', ja: 'ランキングセグメント', en: 'Ranking Segments' },
  ),
  ratings: createLabels(
    { ko: '평점', ja: '評価', en: 'Rating' },
    { ko: '평점', ja: '評価', en: 'Ratings' },
  ),
  reviews: createLabels(
    { ko: '리뷰', ja: 'レビュー', en: 'Review' },
    { ko: '리뷰', ja: 'レビュー', en: 'Reviews' },
  ),
  review_likes: createLabels(
    { ko: '리뷰 좋아요', ja: 'レビューいいね', en: 'Review Like' },
    { ko: '리뷰 좋아요', ja: 'レビューいいね', en: 'Review Likes' },
  ),
  roles: createLabels(
    { ko: '역할', ja: 'ロール', en: 'Role' },
    { ko: '역할', ja: 'ロール', en: 'Roles' },
  ),
  'auth-tokens': createLabels(
    { ko: '인증 토큰', ja: '認証トークン', en: 'Auth Token' },
    { ko: '인증 토큰', ja: '認証トークン', en: 'Auth Tokens' },
  ),
  seats: createLabels(
    { ko: '좌석', ja: '席', en: 'Seat' },
    { ko: '좌석', ja: '席', en: 'Seats' },
  ),
  stores: createLabels(
    { ko: '매장', ja: '店舗', en: 'Store' },
    { ko: '매장', ja: '店舗', en: 'Stores' },
  ),
  store_likes: createLabels(
    { ko: '가게 좋아요', ja: 'お店いいね', en: 'Store Like' },
    { ko: '가게 좋아요', ja: 'お店いいね', en: 'Store Likes' },
  ),
  store_mbti_profiles: createLabels(
    { ko: '매장 MBTI 분석', ja: '店舗MBTI分析', en: 'Store MBTI Profile' },
    { ko: '매장 MBTI 분석', ja: '店舗MBTI分析', en: 'Store MBTI Profiles' },
  ),
  store_opening_hours: createLabels(
    { ko: '영업 시간', ja: '営業時間', en: 'Opening Hour' },
    { ko: '영업 시간', ja: '営業時間', en: 'Opening Hours' },
  ),
  store_price_range: createLabels(
    { ko: '가격대', ja: '価格帯', en: 'Price Range' },
    { ko: '가격대', ja: '価格帯', en: 'Price Ranges' },
  ),
  popularity_analytics: createLabels(
    {
      ko: '인기도 결과 분석',
      ja: '人気度結果の分析',
      en: 'Popularity Analytics',
    },
    {
      ko: '인기도 결과 분석',
      ja: '人気度結果の分析',
      en: 'Popularity Analyticses',
    },
  ),
  store_ranking_factors: createLabels(
    {
      ko: '매장 랭킹 요소',
      ja: '店舗ランキング要素',
      en: 'Store Ranking Factor',
    },
    {
      ko: '매장 랭킹 요소',
      ja: '店舗ランキング要素',
      en: 'Store Ranking Factors',
    },
  ),
  store_rankings: createLabels(
    { ko: '매장 랭킹', ja: '店舗ランキング', en: 'Store Ranking' },
    { ko: '매장 랭킹', ja: '店舗ランキング', en: 'Store Rankings' },
  ),
  store_special_hours: createLabels(
    { ko: '특별 영업 시간', ja: '特別営業時間', en: 'Special Opening Hour' },
    {
      ko: '특별 영업 시간',
      ja: '特別営業時間',
      en: 'Special Opening Hours',
    },
  ),
  tenants: createLabels(
    { ko: '테넌트', ja: 'テナント', en: 'Tenant' },
    { ko: '테넌트', ja: 'テナント', en: 'Tenants' },
  ),
  users: createLabels(
    { ko: '사용자', ja: 'ユーザー', en: 'User' },
    { ko: '사용자', ja: 'ユーザー', en: 'Users' },
  ),
} as const
