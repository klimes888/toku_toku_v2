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
  buildVerificationEmailHTML,
  buildVerificationEmailSubject,
} from '@/lib/email/auth-verification'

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
    verify: {
      generateEmailHTML: ({ req, token, user }) =>
        buildVerificationEmailHTML({
          req,
          token,
          user: {
            email: user.email,
            username: user.username,
          },
        }),
      generateEmailSubject: () => buildVerificationEmailSubject(),
    },
    useAPIKey: false,
  },
  bootstrap: true,
  access: {
    admin: ({ req }) => canAccessAdminByAccountType(req),
  },
  fields: [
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
