import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'

export const SignupVerificationTokens: ExtendCollectType = {
  slug: 'auth-tokens',
  labels: COLLECTION_LABELS['auth-tokens'],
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
      name: 'type',
      type: 'select',
      required: true,
      index: true,
      options: [
        { label: 'OTP', value: 'otp' },
        { label: 'Email Verification', value: 'email_verification' },
        { label: 'Password Reset', value: 'password_reset' },
        { label: 'Login', value: 'login' },
        { label: 'Other', value: 'other' },
      ],
    },
    {
      name: 'purpose',
      type: 'textarea',
      required: true,
      index: true,
    },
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
