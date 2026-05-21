type Id = number | string

export type FeatureUserCalculationResult = {
  status: 'active' | 'draft' | 'needs_update'
  preference_completeness: number
  confidence_score: number
  feature_scores: Array<{
    type: string
    value: string
    score: number
    negative_score?: number
    confidence_score?: number
    source?: string
    weight?: number
    reason?: string
  }>
  match_vector: Record<string, number>
  summary: { ko: string; ja: string; en: string }
  strong_preferences: Array<{
    type: string
    value: string
    label?: { ko: string; ja: string; en: string }
    score?: number
  }>
  weak_preferences: Array<{
    type: string
    value: string
    label?: { ko: string; ja: string; en: string }
    score?: number
  }>
  last_calculated_at: string
}

export async function calculateFeatureUser(args: {
  profile: { id: Id } & Record<string, unknown>
}): Promise<FeatureUserCalculationResult> {
  const { profile } = args

  // TODO(phase-2): Implement rule-based preference calculation
  // - Read onboarding/survey answers
  // - Read behavior signals (likes, visits, saves, etc.)
  // - Emit feature_scores (type/value score + negative_score + weight + confidence)
  // - Convert to match_vector (negative/weight/confidence reflected)
  // - Produce localized summary + strong/weak preferences
  // - Determine preference_completeness and overall confidence_score
  void profile

  return {
    status: 'draft',
    preference_completeness: 0,
    confidence_score: 0,
    feature_scores: [],
    match_vector: {},
    summary: { ko: '', ja: '', en: '' },
    strong_preferences: [],
    weak_preferences: [],
    last_calculated_at: new Date().toISOString(),
  }
}

