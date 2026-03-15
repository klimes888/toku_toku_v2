import { ExtendCollectType } from "@/collections/shared";


export const Users: ExtendCollectType = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
  },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 7,
    lockTime: 15 * 60 * 1000, // 30 minutes
    maxLoginAttempts: 5, // 5 attempts
    cookies: {
      sameSite: 'Lax',
      domain: undefined,
      secure: process.env.NODE_ENV === 'production',
    },
    loginWithUsername: {
      allowEmailLogin: false,
      requireEmail: false,
      requireUsername: true,
    },
    useAPIKey: false,
  },
  bootstrap: true,
  fields: [],
}
