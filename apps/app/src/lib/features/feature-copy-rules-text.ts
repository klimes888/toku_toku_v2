import { CombinationFeatureRule, SingleFeatureRule } from './feature-copy-rules'

export const FEATURE_SINGLE_COPY_RULES: SingleFeatureRule[] = [
  {
    id: 'mood_lively',
    type: 'mood',
    value: 'lively',
    minScore10: 8,
    tone: 'positive',
    title: {
      ko: '분위기 꽤 살아있어요',
      ja: 'いい感じに賑やか',
      en: 'Lively in a good way',
    },
    description: {
      ko: '대화 소리와 술자리 텐션이 자연스럽게 어울리는 곳이에요.',
      ja: '会話の声と飲みの空気感が自然になじむ、ほどよく活気のあるお店です。',
      en: 'The kind of spot where good conversation and a lively drinking mood come naturally.',
    },
  },
  {
    id: 'mood_quiet',
    type: 'mood',
    value: 'quiet',
    minScore10: 8,
    tone: 'positive',
    title: {
      ko: '조용히 한잔하기 좋아요',
      ja: '静かに飲みたい日に',
      en: 'Good for a quiet drink',
    },
    description: {
      ko: '시끄럽게 떠들기보다 차분하게 머물기 좋은 무드예요.',
      ja: 'にぎやかに騒ぐより、落ち着いて過ごしたい日に合う雰囲気です。',
      en: 'Better for settling in calmly than for a loud night out.',
    },
  },
  {
    id: 'mood_cozy',
    type: 'mood',
    value: 'cozy',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '편하게 스며드는 무드',
      ja: 'すっと落ち着ける空気感',
      en: 'Easy to settle into',
    },
    description: {
      ko: '괜히 오래 앉아 있고 싶은, 편안한 분위기가 느껴져요.',
      ja: 'つい長居したくなるような、気取らない居心地の良さがあります。',
      en: 'Comfortable without trying too hard—the kind of place you may want to stay a little longer.',
    },
  },
  {
    id: 'store_type_counter_main',
    type: 'store_type',
    value: 'counter_main',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '카운터 중심이라 혼자 가기 좋아요',
      ja: 'カウンター中心で一人でも入りやすい',
      en: 'Counter seating works well solo',
    },
    description: {
      ko: '혼자 앉기 편하고, 직원과 자연스럽게 대화를 시작하기 좋은 구조예요.',
      ja: '一人でも座りやすく、スタッフとも自然に会話を始めやすい造りです。',
      en: 'A counter-focused layout that makes solo visits and casual staff conversation feel natural.',
    },
  },
  {
    id: 'purpose_drink_alone',
    type: 'purpose',
    value: 'drink_alone',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '혼술하기 부담 없어요',
      ja: '一人飲みもしやすい',
      en: 'Solo-friendly',
    },
    description: {
      ko: '혼자 가도 어색함이 덜하고, 가볍게 한잔하기 좋은 타입이에요.',
      ja: '一人でも気まずくなりにくく、軽く一杯やりたいときに使いやすいタイプです。',
      en: 'Comfortable enough to visit alone when you just want a casual drink.',
    },
  },
  {
    id: 'accessibility_solo_friendly',
    type: 'accessibility',
    value: 'solo_friendly',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '혼자 가기 편한 곳이에요',
      ja: '一人でも入りやすい',
      en: 'Easy to visit solo',
    },
    description: {
      ko: '혼자 들어가도 어색함이 덜하고, 편하게 자리를 잡기 좋은 타입이에요.',
      ja: '一人でも気まずくなりにくく、自然に席につきやすいタイプです。',
      en: 'Comfortable to enter alone and easy to settle into without feeling out of place.',
    },
  },
  {
    id: 'accessibility_foreigner_friendly',
    type: 'accessibility',
    value: 'foreigner_friendly',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '여행자도 부담 적어요',
      ja: '旅行者でも入りやすい',
      en: 'Traveler-friendly',
    },
    description: {
      ko: '외국인 여행객도 주문과 이용에 부담을 덜 느낄 만한 곳이에요.',
      ja: '外国人旅行者でも、注文や利用のハードルを感じにくいお店です。',
      en: 'Approachable for international visitors when it comes to ordering and using the venue.',
    },
  },
  {
    id: 'purpose_just_talk',
    type: 'purpose',
    value: 'just_talk',
    minScore10: 6,
    tone: 'neutral',
    title: {
      ko: '수다 떨며 마시기 좋아요',
      ja: '話しながら飲むのにちょうどいい',
      en: 'Easy drinks and chat',
    },
    description: {
      ko: '술도 마시고 이야기도 이어가기 좋은, 부담 없는 대화 무드예요.',
      ja: '飲みながら会話も続けやすい、肩肘張らないムードです。',
      en: 'A relaxed mood for drinks that can easily turn into a long conversation.',
    },
  },
  {
    id: 'purpose_language_practice',
    type: 'purpose',
    value: 'language_practice',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '일본어로 말 걸어보기 좋아요',
      ja: '日本語で話してみたい日に',
      en: 'Good for practicing Japanese',
    },
    description: {
      ko: '직원이나 주변 손님과 자연스럽게 말을 섞어보기 좋은 분위기예요.',
      ja: 'スタッフや周りのお客さんと、自然に日本語で会話を始めやすい雰囲気です。',
      en: 'A setting where it feels natural to start a little conversation in Japanese with staff or nearby guests.',
    },
  },
  {
    id: 'purpose_food_exploration',
    type: 'purpose',
    value: 'food_exploration',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '미식 탐방용으로 좋아요',
      ja: 'グルメ開拓したい日に',
      en: 'Made for food exploration',
    },
    description: {
      ko: '대표 메뉴와 지역 음식을 중심으로 새로운 맛을 찾아보기 좋은 곳이에요.',
      ja: '看板料理やご当地グルメを中心に、新しい味を開拓しやすいお店です。',
      en: 'A strong pick for discovering signature dishes and local flavors.',
    },
  },
  {
    id: 'food_yakitori',
    type: 'food',
    value: 'yakitori',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '야키토리 먼저 봐도 좋아요',
      ja: 'まず焼き鳥を見たい',
      en: 'Start with the yakitori',
    },
    description: {
      ko: '꼬치 한두 개에 술이 붙는, 야키토리 기대감이 있는 구성이에요.',
      ja: '串をつまみながら一杯、という流れが自然に浮かぶ焼き鳥寄りの内容です。',
      en: 'The menu points toward that classic “skewers first, drinks next” kind of night.',
    },
  },
  {
    id: 'food_dining_focused',
    type: 'food',
    value: 'dining_focused',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '식사까지 제대로 즐기기 좋아요',
      ja: '食事もしっかり楽しめる',
      en: 'Good for a proper meal',
    },
    description: {
      ko: '술만 가볍게 마시는 곳보다는, 식사까지 만족스럽게 챙기기 좋은 구성이에요.',
      ja: '軽く飲むだけでなく、食事までしっかり楽しみたい日に向く構成です。',
      en: 'A better fit when you want a satisfying meal, not just a quick drink.',
    },
  },
  {
    id: 'food_signature_dish',
    type: 'food',
    value: 'signature_dish',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '대표 메뉴를 보고 갈 만해요',
      ja: '看板メニュー目当てで行きたい',
      en: 'Worth visiting for the signature dish',
    },
    description: {
      ko: '이 가게만의 뚜렷한 대표 메뉴를 중심으로 고르기 좋은 곳이에요.',
      ja: 'その店らしさが伝わる看板メニューを目当てに選びやすいお店です。',
      en: 'A place with a clear signature dish that gives you a strong reason to visit.',
    },
  },
  {
    id: 'drink_beer',
    type: 'drink',
    value: 'beer',
    minScore10: 7,
    tone: 'neutral',
    title: {
      ko: '맥주가 당기는 조합',
      ja: 'ビールが欲しくなる組み合わせ',
      en: 'Made for beer cravings',
    },
    description: {
      ko: '짭짤하고 고소한 안주와 맥주 한 잔이 잘 맞을 만한 구성이에요.',
      ja: '塩気や香ばしさのあるつまみと、ビールの相性が良さそうな内容です。',
      en: 'The kind of savory, snackable lineup that makes a beer feel like the right call.',
    },
  },
  {
    id: 'drink_highball',
    type: 'drink',
    value: 'highball',
    minScore10: 7,
    tone: 'positive',
    title: {
      ko: '하이볼 한잔하기 좋은 곳',
      ja: 'ハイボールで軽く一杯',
      en: 'Highball-ready',
    },
    description: {
      ko: '무겁지 않게 시작하기 좋은, 하이볼과 잘 맞는 분위기예요.',
      ja: '重すぎずに飲み始めたい日に、ハイボールがしっくり来る雰囲気です。',
      en: 'A good fit for starting light with a highball in hand.',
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
      ko: '가볍게 텐션 올리기 좋아요',
      ja: '気軽にテンションを上げたい日に',
      en: 'Easygoing with a little buzz',
    },
    description: {
      ko: '너무 격식 차리지 않고, 친구들과 편하게 분위기 타기 좋은 조합이에요.',
      ja: 'かしこまりすぎず、友人と気軽に盛り上がりやすい組み合わせです。',
      en: 'Casual enough to relax, lively enough to get the night going with friends.',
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
      ko: '차분하게 오래 있고 싶은 곳',
      ja: '落ち着いて長居したくなる',
      en: 'Calm, cozy, stay-a-while',
    },
    description: {
      ko: '조용한 무드에 편안함까지 있어, 천천히 이야기 나누기 좋아요.',
      ja: '静かな空気感に居心地の良さもあって、ゆっくり話したい日に合います。',
      en: 'Quiet and comfortable—good for taking your time over a proper conversation.',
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
      ko: '혼자 조용히 리셋하기',
      ja: '一人で静かにリセット',
      en: 'Quiet solo reset',
    },
    description: {
      ko: '혼자 앉아 한잔하며 하루를 정리하기 좋은 분위기예요.',
      ja: '一人で座って一杯飲みながら、少し気持ちを整えたい日に向いています。',
      en: 'A nice match for ending the day quietly with a drink by yourself.',
    },
  },
  {
    id: 'solo_counter',
    requires: [
      { type: 'accessibility', value: 'solo_friendly', minScore10: 7 },
      { type: 'store_type', value: 'counter_main', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '혼자 들어가 카운터에 앉기 딱 좋아요',
      ja: '一人で入ってカウンターに座りやすい',
      en: 'An easy solo counter pick',
    },
    description: {
      ko: '혼자 방문해도 부담이 적고, 카운터에서 편하게 한잔하기 좋은 조합이에요.',
      ja: '一人でも入りやすく、カウンターで気軽に一杯やりやすい組み合わせです。',
      en: 'Low-pressure for solo visitors and well suited to settling in at the counter for a drink.',
    },
  },
  {
    id: 'language_counter',
    requires: [
      { type: 'purpose', value: 'language_practice', minScore10: 7 },
      { type: 'store_type', value: 'counter_main', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '카운터에서 일본어로 한마디',
      ja: 'カウンターで日本語を試したい日に',
      en: 'Practice Japanese at the counter',
    },
    description: {
      ko: '직원과 거리가 가까워, 짧게라도 일본어로 대화를 시작해보기 좋은 분위기예요.',
      ja: 'スタッフとの距離が近く、短い会話から日本語を試しやすい雰囲気です。',
      en: 'The counter setup makes it easier to try a short Japanese conversation with staff.',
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
      ko: '맥주 × 야키토리 국룰 조합',
      ja: 'ビール × 焼き鳥の王道',
      en: 'Beer × yakitori classic',
    },
    description: {
      ko: '꼬치 한 입, 맥주 한 모금으로 시작하기 좋은 안정적인 조합이에요.',
      ja: '串を一口、ビールを一口。そんな始め方がしっくり来る王道の組み合わせです。',
      en: 'A dependable first-round combo: one bite of yakitori, one sip of beer.',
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
      ko: '하이볼 × 야키토리로 가볍게',
      ja: 'ハイボール × 焼き鳥で軽めに',
      en: 'Highball × yakitori, easy mode',
    },
    description: {
      ko: '기름진 꼬치에 산뜻한 하이볼을 곁들이기 좋은 밸런스예요.',
      ja: '香ばしい焼き鳥に、すっきりしたハイボールを合わせたくなるバランスです。',
      en: 'A clean balance: savory skewers with a crisp highball on the side.',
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
      ko: '수다에 술이 술술 붙는 곳',
      ja: '会話にお酒がついてくる感じ',
      en: 'Drinks that follow the conversation',
    },
    description: {
      ko: '가볍게 이야기하다 보면 자연스럽게 한 잔 더 하게 되는 분위기예요.',
      ja: '軽く話しているうちに、自然ともう一杯いきたくなるような雰囲気です。',
      en: 'The kind of vibe where one casual chat can easily turn into one more round.',
    },
  },
  {
    id: 'travel_local',
    requires: [
      { type: 'purpose', value: 'travel_friendly', minScore10: 7 },
      { type: 'mood', value: 'local', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '여행 중 로컬 감성 찍기 좋은 곳',
      ja: '旅先でローカル感を味わいたい日に',
      en: 'Local flavor for your trip',
    },
    description: {
      ko: '관광지 느낌보다 현지 무드에 가까워서, 여행 중 한 끼 술자리로 기억에 남기 좋아요.',
      ja: '観光地っぽさよりも地元の空気感があり、旅先の一杯として記憶に残りやすいタイプです。',
      en: 'Less touristy, more local—an easy pick when you want the night to feel like part of the trip.',
    },
  },
  {
    id: 'language_local',
    requires: [
      { type: 'purpose', value: 'language_practice', minScore10: 7 },
      { type: 'mood', value: 'local', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '로컬 분위기에서 일본어 실전',
      ja: 'ローカルな空気で日本語を試す',
      en: 'Practice Japanese in a local setting',
    },
    description: {
      ko: '관광객용 분위기보다 현지 무드가 강해, 일본어로 자연스럽게 말 걸어보기 좋아요.',
      ja: '観光客向けすぎない地元の空気感があり、日本語で自然に話しかけやすい組み合わせです。',
      en: 'A more local-feeling setting where trying a natural conversation in Japanese feels more authentic.',
    },
  },
  {
    id: 'travel_yatai',
    requires: [
      { type: 'purpose', value: 'travel_friendly', minScore10: 7 },
      { type: 'store_type', value: 'yatai', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '여행 기분 제대로 나는 야타이',
      ja: '旅気分が上がる屋台使い',
      en: 'Yatai vibes for travelers',
    },
    description: {
      ko: '가볍게 앉아 한잔하기 좋아서, 후쿠오카 여행의 밤 분위기를 느끼기 좋은 조합이에요.',
      ja: '気軽に座って一杯やりやすく、福岡の夜らしさを感じたい日に合う組み合わせです。',
      en: 'A casual stall-style stop that can make a Fukuoka night feel a little more memorable.',
    },
  },
  {
    id: 'sake_sashimi',
    requires: [
      { type: 'drink', value: 'rice_wine', minScore10: 7 },
      { type: 'food', value: 'sashimi', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '사케 × 사시미로 깔끔하게',
      ja: '日本酒 × 刺身でしっぽり',
      en: 'Sake × sashimi, clean and classic',
    },
    description: {
      ko: '신선한 회 한 점에 사케를 곁들이기 좋은, 차분하고 깔끔한 술자리 조합이에요.',
      ja: '刺身をつまみながら日本酒を合わせたくなる、落ち着いた王道の飲み方です。',
      en: 'A clean, classic pairing for when sashimi and sake sound like the right pace.',
    },
  },
  {
    id: 'sake_seafood',
    requires: [
      { type: 'drink', value: 'rice_wine', minScore10: 7 },
      { type: 'food', value: 'seafood', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '해산물에 사케 한잔',
      ja: '魚介に日本酒を合わせたい',
      en: 'Seafood with sake',
    },
    description: {
      ko: '해산물 안주에 사케를 천천히 맞춰가기 좋은, 깔끔한 취향의 조합이에요.',
      ja: '魚介系のつまみに日本酒をゆっくり合わせたいときにしっくり来る組み合わせです。',
      en: 'A polished match for easing into seafood plates with sake on the side.',
    },
  },
  {
    id: 'wine_romantic',
    requires: [
      { type: 'drink', value: 'wine', minScore10: 7 },
      { type: 'mood', value: 'romantic', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '와인 한잔이 어울리는 무드',
      ja: 'ワインが似合うムード',
      en: 'Wine fits the mood',
    },
    description: {
      ko: '분위기를 조금 더 챙기고 싶은 날, 와인과 함께 천천히 머물기 좋은 조합이에요.',
      ja: '少し雰囲気も大事にしたい日に、ワイン片手にゆっくり過ごしやすい組み合わせです。',
      en: 'A good fit for lingering a little longer when the mood matters as much as the drink.',
    },
  },
  {
    id: 'couple_romantic',
    requires: [
      { type: 'companions', value: 'couple', minScore10: 7 },
      { type: 'mood', value: 'romantic', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '둘이서 분위기 잡기 좋은 날',
      ja: '二人で雰囲気を楽しみたい日に',
      en: 'A two-person mood pick',
    },
    description: {
      ko: '과하게 부담스럽진 않지만, 둘이서 천천히 이야기 나누기 좋은 무드예요.',
      ja: '気合いを入れすぎず、二人でゆっくり話したい日に合う雰囲気です。',
      en: 'Not too formal, but still thoughtful enough for an easy two-person night out.',
    },
  },
  {
    id: 'friends_lively',
    requires: [
      { type: 'companions', value: 'friends', minScore10: 7 },
      { type: 'mood', value: 'lively', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '친구들이랑 분위기 타기 좋아요',
      ja: '友だちと盛り上がりたい日に',
      en: 'Built for a friends night',
    },
    description: {
      ko: '오랜만에 모여도 금방 대화가 풀릴 것 같은, 밝고 편한 술자리 무드예요.',
      ja: '久しぶりに集まってもすぐ会話がほどけそうな、明るく気軽な飲みの空気感です。',
      en: 'A relaxed, upbeat setting that makes it easy for a friends night to get going.',
    },
  },
  {
    id: 'meet_people_lively',
    requires: [
      { type: 'purpose', value: 'meet_people', minScore10: 7 },
      { type: 'mood', value: 'lively', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '새로운 사람과 섞이기 좋은 분위기',
      ja: '新しい人と自然に交われる雰囲気',
      en: 'A social setting for meeting people',
    },
    description: {
      ko: '활기찬 분위기 덕분에 옆자리 손님이나 새로운 사람과 대화를 시작하기 좋아요.',
      ja: '賑やかな空気があり、隣のお客さんや新しい人とも会話を始めやすい雰囲気です。',
      en: 'The lively atmosphere makes it easier to strike up a conversation with nearby or new people.',
    },
  },
  {
    id: 'opposite_sex_mixed_lively',
    requires: [
      { type: 'purpose', value: 'opposite_sex_talk', minScore10: 7 },
      { type: 'gender_group', value: 'mixed', minScore10: 7 },
      { type: 'mood', value: 'lively', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '자연스럽게 새로운 대화를 기대해볼 만해요',
      ja: '自然な出会いや会話を期待したい日に',
      en: 'A lively setting for new conversations',
    },
    description: {
      ko: '성비가 비교적 균형 있고 분위기가 활기차, 새로운 대화가 생기기 좋은 조합이에요.',
      ja: '男女のバランスが比較적よく、賑やかな空気の中で自然な会話が生まれやすい組み合わせです。',
      en: 'A relatively balanced and lively crowd where new conversations may happen more naturally.',
    },
  },
  {
    id: 'group_dining_beer',
    requires: [
      { type: 'companions', value: 'group', minScore10: 7 },
      { type: 'drink', value: 'beer', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '여럿이 맥주로 시작하기 좋은 곳',
      ja: 'みんなでビールから始めやすい',
      en: 'Easy beer start for groups',
    },
    description: {
      ko: '단체로 가도 첫 잔을 맞추기 쉬운, 가볍고 안정적인 모임 조합이에요.',
      ja: 'グループでも最初の一杯を合わせやすい、気軽で安定感のある使い方です。',
      en: 'An easy group option when starting with beer feels like the safest first move.',
    },
  },
  {
    id: 'budget_casual',
    requires: [
      { type: 'budget', value: 'reasonable_price', minScore10: 7 },
      { type: 'mood', value: 'casual', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '부담 없이 고르기 좋은 선택지',
      ja: '気軽に選びやすい一軒',
      en: 'Easy on the wallet, easy to choose',
    },
    description: {
      ko: '가격 부담을 크게 잡지 않고도 편하게 들르기 좋은, 데일리 술집 느낌이에요.',
      ja: '価格の重さを気にしすぎず、普段使いしやすいカジュアルな一軒です。',
      en: 'Casual and approachable—the kind of place that does not make the bill feel like the main event.',
    },
  },
  {
    id: 'premium_romantic',
    requires: [
      { type: 'mood', value: 'premium', minScore10: 7 },
      { type: 'mood', value: 'romantic', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '조금 특별한 날에 어울려요',
      ja: '少し特別な日に似合う',
      en: 'For a slightly special night',
    },
    description: {
      ko: '분위기와 고급감을 함께 챙기고 싶을 때 어울리는, 살짝 힘준 선택지예요.',
      ja: '雰囲気と上質感のどちらも少し大事にしたい日に合う、ほどよく特別感のある選択です。',
      en: 'A more polished pick for nights when you want the mood to feel a little elevated.',
    },
  },
  {
    id: 'hidden_local',
    requires: [
      { type: 'mood', value: 'hidden', minScore10: 7 },
      { type: 'mood', value: 'local', minScore10: 7 },
    ],
    tone: 'positive',
    title: {
      ko: '아는 사람만 찾을 것 같은 로컬 무드',
      ja: '知っている人が通いそうなローカル感',
      en: 'Low-key local find',
    },
    description: {
      ko: '화려하게 드러나기보다, 조용히 알고 싶은 숨은 로컬 감성이 있는 조합이에요.',
      ja: '派手に目立つというより、こっそり覚えておきたくなるローカルな雰囲気です。',
      en: 'More low-key than flashy—the kind of local-feeling spot you may want to keep in your back pocket.',
    },
  },
  {
    id: 'ramen_late_drink',
    requires: [
      { type: 'food', value: 'ramen', minScore10: 7 },
      { type: 'drink', value: 'beer', minScore10: 6 },
    ],
    tone: 'positive',
    title: {
      ko: '맥주 후 라멘까지 딱 좋아요',
      ja: 'ビールから〆ラーメンまで',
      en: 'Beer first, ramen finish',
    },
    description: {
      ko: '가볍게 마시고 마지막에 라멘으로 마무리하기 좋은 흐름이에요.',
      ja: '軽く飲んで、最後にラーメンで締める流れが自然に作れそうです。',
      en: 'A natural flow for starting with beer and ending with ramen.',
    },
  },
]
