import { CombinationFeatureRule, SingleFeatureRule } from './feature-copy-rules'

export const FEATURE_SINGLE_COPY_RULES: SingleFeatureRule[] = [
  {
    id: 'mood_lively',
    type: 'mood',
    value: 'lively',
    minScore10: 8,
    tone: 'positive',
    title: {
      ko: '활기찬 분위기',
      ja: '活気のある雰囲気',
      en: 'Lively mood',
    },
    description: {
      ko: '대화가 활발하고 에너지 있는 분위기예요.',
      ja: '会話が弾みやすい、活気のある雰囲気です。',
      en: 'A lively place where conversation flows easily.',
    },
  },
  {
    id: 'mood_quiet',
    type: 'mood',
    value: 'quiet',
    minScore10: 8,
    tone: 'positive',
    title: {
      ko: '차분한 분위기',
      ja: '落ち着いた雰囲気',
      en: 'Calm atmosphere',
    },
    description: {
      ko: '조용히 머물기 좋은 톤이에요.',
      ja: '静かに過ごしやすいトーンです。',
      en: 'A calm tone that’s easy to settle into.',
    },
  },
  {
    id: 'mood_cozy',
    type: 'mood',
    value: 'cozy',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '아늑한 무드',
      ja: '居心地の良いムード',
      en: 'Cozy vibe',
    },
    description: {
      ko: '아늑하고 편안한 분위기예요.',
      ja: '居心地がよく、リラックスできます。',
      en: 'Cozy and comfortable.',
    },
  },
  {
    id: 'purpose_drink_alone',
    type: 'purpose',
    value: 'drink_alone',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '혼자 방문하기 좋아요',
      ja: '一人でも入りやすい',
      en: 'Great for solo',
    },
    description: {
      ko: '혼자 방문해도 부담이 적은 편이에요.',
      ja: '一人でも入りやすい雰囲気です。',
      en: 'Feels comfortable even when visiting alone.',
    },
  },
  {
    id: 'purpose_just_talk',
    type: 'purpose',
    value: 'just_talk',
    minScore10: 6,
    tone: 'neutral',
    title: {
      ko: '가볍게 대화하기 좋아요',
      ja: '会話を楽しみやすい',
      en: 'Good for chatting',
    },
    description: {
      ko: '가볍게 이야기하며 마시기 좋은 편이에요.',
      ja: '会話しながら飲むのに向いています。',
      en: 'Nice for casual drinks with conversation.',
    },
  },
  {
    id: 'food_yakitori',
    type: 'food',
    value: 'yakitori',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '야키토리 기대해볼 만해요',
      ja: '焼き鳥が期待できる',
      en: 'Yakitori worth trying',
    },
    description: {
      ko: '야키토리를 기대해볼 만한 구성/평가예요.',
      ja: '焼き鳥を試してみる価値がありそうです。',
      en: 'Yakitori looks like a strong pick here.',
    },
  },
  {
    id: 'drink_beer',
    type: 'drink',
    value: 'beer',
    minScore10: 7,
    tone: 'neutral',
    title: {
      ko: '맥주와 잘 어울려요',
      ja: 'ビールが合う',
      en: 'Good with beer',
    },
    description: {
      ko: '맥주와 잘 맞는 메뉴 구성이 있어요.',
      ja: 'ビールに合うメニュー構成です。',
      en: 'Menu selection pairs nicely with beer.',
    },
  },
  {
    id: 'drink_highball',
    type: 'drink',
    value: 'highball',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '하이볼을 즐기기 좋아요',
      ja: 'ハイボールが楽しめる',
      en: 'Highball-friendly',
    },
    description: {
      ko: '하이볼을 즐기기 좋은 매장이에요.',
      ja: 'ハイボールを楽しみやすいお店です。',
      en: 'A great spot to enjoy highballs.',
    },
  },
]

export const FEATURE_COMBINATION_COPY_RULES: CombinationFeatureRule[] = [
  {
    id: 'mood_lively_casual',
    requires: [
      { type: 'mood', value: 'lively', minScore10: 7 },
      { type: 'mood', value: 'casual', minScore10: 6 },
    ],
    tone: 'positive',
    title: {
      ko: '밝고 편한 대화 무드',
      ja: '明るく気軽な会話ムード',
      en: 'Bright, easy-going vibe',
    },
    description: {
      ko: '밝고 편하게 대화하기 좋은 분위기예요.',
      ja: '明るく気軽に会話しやすい雰囲気です。',
      en: 'Bright and easy for casual conversation.',
    },
  },
  {
    id: 'mood_quiet_cozy',
    requires: [
      { type: 'mood', value: 'quiet', minScore10: 7 },
      { type: 'mood', value: 'cozy', minScore10: 6 },
    ],
    tone: 'positive',
    title: {
      ko: '차분하고 아늑해요',
      ja: '落ち着いて居心地が良い',
      en: 'Calm and cozy',
    },
    description: {
      ko: '차분하고 아늑해서 오래 머물기 좋아요.',
      ja: '落ち着いていて居心地がよく、長居しやすいです。',
      en: 'Calm and cozy, easy to stay a while.',
    },
  },
  {
    id: 'solo_quiet',
    requires: [
      { type: 'purpose', value: 'drink_alone', minScore10: 7 },
      { type: 'mood', value: 'quiet', minScore10: 6 },
    ],
    tone: 'positive',
    title: {
      ko: '혼자 조용히 한 잔',
      ja: '一人で静かに一杯',
      en: 'Quiet solo drink',
    },
    description: {
      ko: '혼자 조용히 한잔하기 좋은 매장이에요.',
      ja: '一人で静かに一杯やりたい日に向いています。',
      en: 'A good fit for a quiet solo drink.',
    },
  },
  {
    id: 'beer_yakitori',
    requires: [
      { type: 'drink', value: 'beer', minScore10: 7 },
      { type: 'food', value: 'yakitori', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '맥주 x 야키토리',
      ja: 'ビール × 焼き鳥',
      en: 'Beer + yakitori',
    },
    description: {
      ko: '맥주와 야키토리 조합을 기대해볼 만해요.',
      ja: 'ビールと焼き鳥の組み合わせが楽しめそうです。',
      en: 'A classic beer-and-yakitori pairing to look forward to.',
    },
  },
  {
    id: 'highball_yakitori',
    requires: [
      { type: 'drink', value: 'highball', minScore10: 7 },
      { type: 'food', value: 'yakitori', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '하이볼 x 야키토리',
      ja: 'ハイボール × 焼き鳥',
      en: 'Highball + yakitori',
    },
    description: {
      ko: '하이볼과 야키토리 조합이 잘 맞는 매장이에요.',
      ja: 'ハイボールと焼き鳥の相性が良いお店です。',
      en: 'Highballs and yakitori pair especially well here.',
    },
  },
  {
    id: 'lively_just_talk',
    requires: [
      { type: 'mood', value: 'lively', minScore10: 7 },
      { type: 'purpose', value: 'just_talk', minScore10: 6 },
    ],
    tone: 'positive',
    title: {
      ko: '가볍게 대화하며 한 잔',
      ja: '会話しながら気軽に一杯',
      en: 'Casual drinks and chat',
    },
    description: {
      ko: '가볍게 대화하며 마시기 좋은 분위기예요.',
      ja: '会話しながら気軽に飲むのに向いています。',
      en: 'Great for casual drinks while chatting.',
    },
  },
]
