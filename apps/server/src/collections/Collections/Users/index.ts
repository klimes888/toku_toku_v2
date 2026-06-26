import { ExtendCollectType } from '@/collections/shared'
import {
  ACCOUNT_STATUSES,
  ACCOUNT_TYPE,
  canAccessAdminByAccountType,
  GLOBAL_ROLES,
  MEMBERSHIP_LEVELS,
} from '@/access/roles'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import {
  publicSignupEndpoint,
  publicSignupVerifyEndpoint,
} from './apis/signup'
import {
  publicForgotPasswordEndpoint,
  publicForgotPasswordResetEndpoint,
  publicForgotPasswordVerifyEndpoint,
} from './apis/forgot-password'
import {
  publicGoogleCallbackEndpoint,
  publicGoogleStartEndpoint,
  publicLoginEndpoint,
} from './apis/login'
import { normalizeAuthFieldsHook } from './hooks/normalize-auth-fields'

export const Users: ExtendCollectType = {
  slug: 'users',
  labels: COLLECTION_LABELS.users,
  admin: {
    useAsTitle: 'email',
    group: ADMIN_GROUPS.ACCESS,
    description:
      '서비스를 사용하는 사람의 계정과 기본 상태를 관리합니다. 매장이나 운영 범위에 따른 세부 권한은 아래 권한 부여 내역에서 함께 확인합니다.',
  },
  auth: {
    tokenExpiration: 60 * 60 * 24 * 1,
    // tokenExpiration: 60, // 1 minutes
    lockTime: 30 * 60 * 1000, // 15 minutes
    maxLoginAttempts: 10, // 5 attempts
    cookies: {
      sameSite: 'Lax',
      domain: undefined,
      secure: process.env.NODE_ENV === 'production',
    },
    loginWithUsername: {
      allowEmailLogin: true,
      requireEmail: false,
      requireUsername: true,
    },
    useAPIKey: false,
  },
  bootstrap: true,
  hooks: {
    beforeChange: [normalizeAuthFieldsHook],
  },
  access: {
    admin: ({ req }) => canAccessAdminByAccountType(req),
  },
  endpoints: [
    publicSignupEndpoint,
    publicSignupVerifyEndpoint,
    publicLoginEndpoint,
    publicGoogleStartEndpoint,
    publicGoogleCallbackEndpoint,
    publicForgotPasswordEndpoint,
    publicForgotPasswordVerifyEndpoint,
    publicForgotPasswordResetEndpoint,
  ],
  fields: [
    {
      name: 'auth_provider',
      type: 'select',
      defaultValue: 'local',
      options: [
        { label: 'Local', value: 'local' },
        { label: 'Google', value: 'google' },
      ],
      admin: {
        position: 'sidebar',
        description:
          '계정의 주 인증 방식을 표시합니다. 기본값은 일반 로그인이고, Google 계정이 연결되면 Google 정보가 함께 저장됩니다.',
      },
    },
    {
      name: 'google_sub',
      type: 'text',
      unique: true,
      admin: {
        position: 'sidebar',
        description: 'Google OAuth의 고유 사용자 식별자입니다.',
      },
    },
    {
      name: 'google_email',
      type: 'email',
      admin: {
        position: 'sidebar',
        description: 'Google 계정의 이메일 주소입니다.',
      },
    },
    {
      name: 'email_verified',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description:
          '이메일 인증 완료 여부입니다. Google 인증으로 연결된 계정은 true로 저장됩니다.',
      },
    },
    {
      name: 'global_roles',
      type: 'select',
      hasMany: true,
      defaultValue: [],
      options: GLOBAL_ROLES.map((role) => ({
        label: role,
        value: role,
      })),
      admin: {
        position: 'sidebar',
        description:
          '서비스 전체 운영 권한입니다. 플랫폼 전체를 관리하는 상위 관리자에게만 사용합니다.',
      },
    },
    {
      //
      name: 'account_type',
      type: 'select',
      defaultValue: 'consumer',
      required: true,
      options: ACCOUNT_TYPE.map((role) => ({
        label: role,
        value: role,
      })),
      admin: {
        position: 'sidebar',
        description:
          '계정의 성격을 구분합니다. 운영 계정인지, 내부 직원 계정인지, 일반 사용자 계정인지 표시합니다.',
      },
    },
    {
      name: 'account_status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: ACCOUNT_STATUSES.map((status) => ({
        label: status,
        value: status,
      })),
      admin: {
        position: 'sidebar',
        description:
          '계정 사용 상태입니다. 제한됨은 일부 기능만 막고, 정지됨/차단됨은 대부분의 사용이 불가능합니다.',
      },
    },
    {
      name: 'membership_level',
      type: 'select',
      required: true,
      defaultValue: 'member',
      options: MEMBERSHIP_LEVELS.map((level) => ({
        label: level,
        value: level,
      })),
      admin: {
        position: 'sidebar',
        description:
          '회원 등급입니다. 현재는 권한보다는 고객 구분용으로 사용합니다.',
      },
    },
    {
      name: 'access_grants',
      type: 'join',
      collection: 'access_grants',
      on: 'user',
      admin: {
        allowCreate: true,
        defaultColumns: ['role', 'tenant', 'store', 'status'],
        description:
          '이 사용자가 어느 브랜드/그룹이나 매장에서 어떤 역할을 맡고 있는지 보여줍니다.',
      },
    },
  ],
}
