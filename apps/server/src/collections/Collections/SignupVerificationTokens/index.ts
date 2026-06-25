import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'

export const SignupVerificationTokens: ExtendCollectType = {
  slug: 'signup-verification-tokens',
  labels: COLLECTION_LABELS['signup-verification-tokens'],
  access: {
    read: () => false,
    create: () => false,
    update: () => false,
    delete: () => false,
  },
  admin: {
    hidden: true,
    group: ADMIN_GROUPS.ACCESS,
    useAsTitle: 'email',
  },
  endpoints: [],
  fields: [
    {
      name: 'email',
      type: 'email',
      required: true,
      index: true,
    },
    {
      name: 'user',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
    },
    {
      name: 'token',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'expiresAt',
      type: 'date',
      required: true,
      index: true,
    },
    {
      name: 'usedAt',
      type: 'date',
      index: true,
    },
  ],
}
