import type { CollectionBeforeChangeHook } from 'payload'

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export const normalizeAuthFieldsHook: CollectionBeforeChangeHook = ({
  data,
  originalDoc,
}) => {
  if (!data || typeof data !== 'object') {
    return data
  }

  const nextAuthProvider = readText(data.auth_provider)
  const originalAuthProvider = readText(originalDoc?.auth_provider)

  const googleSub = readText(data.google_sub)
  const googleEmail = readText(data.google_email).toLowerCase()

  if (googleSub) {
    data.google_sub = googleSub
  } else {
    delete data.google_sub
  }

  if (googleEmail) {
    data.google_email = googleEmail
  } else {
    delete data.google_email
  }

  if (data.auth_provider == null || nextAuthProvider === '') {
    data.auth_provider = originalAuthProvider || 'local'
  }

  if (data.email_verified == null) {
    data.email_verified = Boolean(googleSub || googleEmail)
  }

  return data
}
