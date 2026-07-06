export type RankingSegmentItem = {
  name: string
  type: 'global' | 'gender' | 'taste' | 'custom'
  label: { en: string; ja: string; ko: string }
  description: string
  is_active: boolean
}

export const RANKING_SEGMENT_ITEMS: RankingSegmentItem[] = [
  {
    name: 'global',
    type: 'global',
    label: { en: 'Overall', ja: '総合', ko: '종합' },
    description: 'Overall popularity ranking across all store types',
    is_active: true,
  },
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
    name: 'party_group',
    type: 'taste',
    label: { en: 'Party / Group', ja: 'グループ', ko: '그룹 / 파티' },
    description: 'Best for groups and parties',
    is_active: true,
  },
]
