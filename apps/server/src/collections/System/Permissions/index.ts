import {
  MANAGED_PERMISSION_RESOURCES,
  PERMISSION_SCOPE_SUPPORTS,
} from '@/access/permission-catalog'
import { PERMISSION_ACTIONS } from '@/access/permissions'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import {
  canAccessAdminByAccountType,
  systemAdminAccess,
} from '@/access/roles'
import { ExtendCollectType } from '@/collections/shared'

export const Permissions: ExtendCollectType = {
  slug: 'permissions',
  labels: COLLECTION_LABELS.permissions,
  admin: {
    useAsTitle: 'key',
    group: ADMIN_GROUPS.ACCESS,
    description:
      '역할이 실제로 할 수 있는 세부 동작 목록입니다. 보통 직접 만들기보다는, 준비된 항목을 역할에 연결해서 사용합니다.',
    defaultColumns: ['key', 'resource', 'action', 'scope_support'],
  },
  access: {
    read: ({ req }) => canAccessAdminByAccountType(req),
    create: systemAdminAccess,
    update: systemAdminAccess,
    delete: systemAdminAccess,
  },
  fields: [
    {
      name: 'key',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        description:
          '각 세부 권한을 구분하는 내부 코드입니다.',
      },
    },
    {
      name: 'resource',
      type: 'select',
      required: true,
      options: MANAGED_PERMISSION_RESOURCES.map((resource) => ({
        label: resource,
        value: resource,
      })),
      index: true,
      admin: {
        description:
          '어느 영역에 대한 권한인지 나타냅니다. 예: 매장, 메뉴, 리뷰, 권한 관리',
      },
    },
    {
      name: 'action',
      type: 'select',
      required: true,
      options: PERMISSION_ACTIONS.map((action) => ({
        label: action,
        value: action,
      })),
      index: true,
      admin: {
        description:
          '무엇을 할 수 있는지 정합니다. 보기, 등록, 수정, 삭제, 관리자 화면 접근이 여기서 나뉩니다.',
      },
    },
    {
      name: 'label',
      type: 'text',
      required: true,
      admin: {
        description: '화면에서 읽기 쉬운 권한 이름입니다.',
      },
    },
    {
      name: 'scope_support',
      type: 'select',
      required: true,
      options: PERMISSION_SCOPE_SUPPORTS.map((scope) => ({
        label: scope,
        value: scope,
      })),
      index: true,
      admin: {
        description:
          '이 권한이 브랜드/그룹 기준인지, 매장 기준인지, 둘 다 가능한지 표시합니다.',
      },
    },
    {
      name: 'is_system_managed',
      type: 'checkbox',
      required: true,
      defaultValue: true,
      admin: {
        description:
          '시스템이 기본으로 관리하는 항목인지 표시합니다. 일반 운영자는 보통 직접 바꾸지 않습니다.',
      },
    },
  ],
}
