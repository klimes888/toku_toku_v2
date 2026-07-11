import { describe, expect, it } from 'vitest'

import {
  isValidFeatureTagValue,
  toSurveyKey,
  validateFeatureMappingValue,
} from './shared'

describe('feature survey shared helpers', () => {
  it('builds a stable survey key from type and version', () => {
    expect(toSurveyKey('onboarding_preference', 2)).toBe(
      'onboarding_preference:v2',
    )
    expect(toSurveyKey('', 1)).toBe('')
  })

  it('validates feature tag type/value pairs', () => {
    expect(isValidFeatureTagValue('mood', 'quiet')).toBe(true)
    expect(isValidFeatureTagValue('mood', 'beer')).toBe(false)
  })

  it('returns an error message for invalid mapping values', () => {
    expect(
      validateFeatureMappingValue('beer', {
        siblingData: { type: 'mood' },
      }),
    ).toContain('mood value는')

    expect(
      validateFeatureMappingValue('quiet', {
        siblingData: { type: 'mood' },
      }),
    ).toBe(true)
  })
})

