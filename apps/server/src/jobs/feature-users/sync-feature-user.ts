import type { PayloadRequest } from 'payload'

import { buildMatchVectorFromFeatureScores } from './feature-vector'
import { calculateFeatureUser } from './calculate-feature-user'
import type { FeatureUser, Profile } from '@/payload-types'

type Id = number | string

type FeatureUserDoc = {
  id?: Id
  profile?: Id | Profile | null
}

type FeatureUserUpsertData = Omit<FeatureUser, 'id' | 'createdAt' | 'updatedAt'>

async function findFeatureUserByProfile(
  req: PayloadRequest,
  profileId: Id,
): Promise<FeatureUserDoc | null> {
  const result = await req.payload.find({
    collection: 'feature_users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    where: {
      profile: {
        equals: profileId,
      },
    },
  })

  return (result.docs[0] as FeatureUserDoc | undefined) ?? null
}

export async function syncFeatureUserForProfile(args: {
  profile: Profile
  req: PayloadRequest
}) {
  const { profile, req } = args
  const profileId = profile.id

  const existing = await findFeatureUserByProfile(req, profileId)
  const result = await calculateFeatureUser({ profile, req })

  if (!result.should_update) {
    return { ...result, feature_user_id: existing?.id ?? null }
  }

  const matchVector =
    Object.keys(result.match_vector ?? {}).length > 0
      ? result.match_vector
      : buildMatchVectorFromFeatureScores(result.feature_scores ?? [])

  const featureUserData: FeatureUserUpsertData = {
    profile: profile.id,
    status: result.status,
    preference_completeness: result.preference_completeness,
    confidence_score: result.confidence_score,
    feature_scores: result.feature_scores,
    match_vector: matchVector,
    summary: result.summary,
    strong_preferences: result.strong_preferences,
    weak_preferences: result.weak_preferences.map(
      ({ reason, type, value }) => ({
        reason,
        type,
        value,
      }),
    ),
    last_calculated_at: result.last_calculated_at,
  }

  let featureUserId: Id | null = null

  if (existing?.id != null) {
    const updated = await req.payload.update({
      id: existing.id,
      collection: 'feature_users',
      data: featureUserData,
      depth: 0,
      overrideAccess: true,
    })
    featureUserId = updated.id
  } else {
    const created = await req.payload.create({
      collection: 'feature_users',
      data: featureUserData,
      depth: 0,
      overrideAccess: true,
    })
    featureUserId = created.id
  }

  return {
    ...result,
    feature_user_id: featureUserId,
  }
}
