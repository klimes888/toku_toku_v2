import type { Payload } from 'payload'

/**
 * Queue helper for feature-users recalculation.
 *
 * NOTE: Do not hook this into onboarding/survey/behavior events in phase-1.
 * TODO(phase-2): call this from the appropriate hooks when user preference inputs change.
 */
export async function queueRecalculateFeatureUserJob(args: {
  payload: Payload
  profileId: number | string
}) {
  const { payload, profileId } = args

  // Payload queue API is available on `payload.jobs.queue`.
  // Keeping the call narrow and typed lightly to avoid fighting generated job types in phase-1.
  const queue = (payload.jobs as unknown as { queue: (args: unknown) => Promise<unknown> })
    .queue

  return queue({
    queue: 'feature-users',
    task: 'recalculateFeatureUsers',
    input: { profileId },
  })
}

