import {
  getManagedStoreFilterWhere,
  getManagedTenantFilterWhere,
} from '@/access/lightweight-access'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { ExtendCollectType } from '@/collections/shared'
import type { CollectionBeforeChangeHook } from 'payload'

type ApprovalPhaseEntry = {
  id?: string | number | null
  approval?: string | null
  update_at?: string | null
  memo?: string | null
}

const setApprovalPhaseUpdateAt: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
}) => {
  if (!data || typeof data !== 'object') {
    return data
  }

  const nextPhases = Array.isArray(data.approval_phase)
    ? (data.approval_phase as ApprovalPhaseEntry[])
    : null

  if (!nextPhases) {
    return data
  }

  const originalPhases = Array.isArray(originalDoc?.approval_phase)
    ? (originalDoc.approval_phase as ApprovalPhaseEntry[])
    : []

  const originalById = new Map<string, ApprovalPhaseEntry>()
  originalPhases.forEach((phase) => {
    if (phase?.id != null) {
      originalById.set(String(phase.id), phase)
    }
  })

  data.approval_phase = nextPhases.map((phase, index) => {
    const originalPhase =
      phase?.id != null
        ? originalById.get(String(phase.id))
        : originalPhases[index]

    const approvalChanged = originalPhase?.approval !== phase.approval

    if (!phase.update_at || approvalChanged) {
      return {
        ...phase,
        update_at: new Date().toISOString(),
      }
    }

    return phase
  })

  return data
}

export const StaffProfiles: ExtendCollectType = {
  slug: 'staff-profiles',
  labels: COLLECTION_LABELS['staff-profiles'],
  access: {
    read: () => true,
    update: () => true,
    create: () => true,
    delete: () => true,
  },
  hooks: {
    beforeChange: [setApprovalPhaseUpdateAt],
  },
  admin: {
    useAsTitle: 'full_name',
    group: ADMIN_GROUPS.ACCESS,
    description:
      '직원과 관리자 정보를 관리하는 인사 프로필입니다. 로그인 계정, 소속 브랜드, 주 매장, 인사 메모를 함께 관리합니다.',
    defaultColumns: [
      'full_name',
      'user',
      'tenant',
      'primary_store',
      'job_title',
      'employment_status',
    ],
  },
  endpoints: [],
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: {
            en: 'Approval',
            ja: '承認',
            ko: '승인',
          },
          fields: [
            {
              name: 'approval',
              label: {
                en: 'approval',
                ja: '承認段階',
                ko: '승인 단계',
              },
              type: 'select',
              required: true,
              defaultValue: 'pending',
              options: [
                {
                  label: { en: 'Approved', ja: '承認完了', ko: '승인 완료' },
                  value: 'approved',
                },
                {
                  label: {
                    en: 'Pending Approval',
                    ja: '承認待ち',
                    ko: '승인 대기',
                  },
                  value: 'pending',
                },
                {
                  label: { en: 'On Hold', ja: '承認保留', ko: '승인 보류' },
                  value: 'on_hold',
                },
                {
                  label: { en: 'Rejected', ja: '承認拒否', ko: '승인 거절' },
                  value: 'rejected',
                },
              ],
            },
            {
              name: 'update_at',
              label: {
                en: 'Update date',
                ja: '変更日',
                ko: '변경일',
              },
              type: 'date',
              admin: {
                readOnly: true,
                description:
                  '승인 단계가 변경되면 자동으로 현재 시간이 기록됩니다.',
                date: {
                  pickerAppearance: 'dayAndTime',
                },
              },
            },
            {
              name: 'memo',
              label: {
                en: 'memo',
                ja: '承認メモ',
                ko: '승인 메모',
              },
              type: 'textarea',
            },
            {
              name: 'inquire_memo',
              label: {
                en: 'inquire',
                ja: '問い合わせメモ',
                ko: '문의 메모',
              },
              type: 'textarea',
            },
            {
              name: 'approved_by',
              label: {
                en: 'Approved by',
                ja: '承認者',
                ko: '승인자',
              },
              type: 'relationship',
              relationTo: 'users',
              admin: {
                readOnly: true,
              },
            },
          ],
        },
        {
          label: {
            en: 'Info',
            ja: '情報',
            ko: '정보',
          },
          fields: [
            {
              name: 'user',
              label: {
                en: 'User',
                ja: 'ユーザー',
                ko: '사용자 계정',
              },
              type: 'relationship',
              relationTo: 'users',
              required: true,
              unique: true,
              index: true,
              filterOptions: {
                account_type: {
                  in: ['staff', 'system'],
                },
              },
              admin: {
                position: 'sidebar',
                description:
                  '이 인사 프로필과 연결된 로그인 계정입니다. 현재는 직원 계정과 시스템 계정만 선택할 수 있습니다.',
              },
            },
            {
              name: 'tenant',
              type: 'relationship',
              relationTo: 'tenants',
              required: true,
              index: true,
              filterOptions: async ({ req }) =>
                getManagedTenantFilterWhere({
                  req,
                  resource: 'staff-profiles',
                  action: 'create',
                }),
              admin: {
                position: 'sidebar',
                description:
                  '이 직원이 소속된 브랜드/그룹입니다. 현재 로그인한 관리자가 관리할 수 있는 브랜드만 선택할 수 있습니다.',
              },
            },
            {
              name: 'primary_store',
              label: {
                en: 'Primary store',
                ja: '主所属店舗',
                ko: '소속 매장',
              },
              type: 'relationship',
              relationTo: 'stores',
              index: true,
              filterOptions: async ({ req }) =>
                getManagedStoreFilterWhere({
                  req,
                  resource: 'staff-profiles',
                  action: 'create',
                }),
              admin: {
                position: 'sidebar',
                description:
                  '이 직원이 주로 근무하는 매장입니다. 매장 단위 관리자 권한과 연결할 때 사용합니다.',
              },
            },
            {
              name: 'access_grants',
              label: {
                en: 'Assigned roles',
                ja: '付与済みロール',
                ko: '부여된 역할',
              },
              type: 'join',
              collection: 'access_grants',
              on: 'user',
              admin: {
                defaultColumns: ['role', 'tenant', 'store', 'status'],
                description:
                  '이 직원 계정에 현재 부여된 역할 목록입니다. 권한 정보의 원본은 Access Grants이며, 이 화면에서는 참고용으로 연결됩니다.',
              },
            },
            {
              name: 'thumbnail',
              type: 'relationship',
              relationTo: 'images',
            },
            {
              name: 'full_name',
              label: {
                en: 'Full name',
                ja: '氏名',
                ko: '이름',
              },
              type: 'text',
              required: true,
            },
            {
              name: 'display_name',
              label: {
                en: 'Display name',
                ja: '表示名',
                ko: '표시 이름',
              },
              type: 'text',
            },
            {
              name: 'family_name',
              label: {
                en: 'Family name',
                ja: '姓',
                ko: '성',
              },
              type: 'text',
            },
            {
              name: 'birth_date',
              label: {
                en: 'Birth date',
                ja: '生年月日',
                ko: '생년월일',
              },
              type: 'date',
              admin: {
                date: {
                  pickerAppearance: 'dayAndTime',
                },
              },
            },
            {
              name: 'address',
              label: {
                en: 'Address',
                ja: '住所',
                ko: '주소',
              },
              type: 'text',
            },
            {
              name: 'phone',
              label: {
                en: 'Phone',
                ja: '携帯電話',
                ko: '휴대전화',
              },
              type: 'text',
            },
            {
              name: 'company_phone',
              label: {
                en: 'Company telephone',
                ja: '社内電話',
                ko: '사내전화',
              },
              type: 'text',
            },
            // {
            //   name: 'department',
            //   label: {
            //     en: 'Department',
            //     ja: '部署',
            //     ko: '부서',
            //   },
            //   type: 'text',
            // },
            // {
            //   name: 'job_title',
            //   label: {
            //     en: 'Job title',
            //     ja: '役職',
            //     ko: '직책',
            //   },
            //   type: 'text',
            // },
            {
              name: 'hired_at',
              label: {
                en: 'Hired date',
                ja: '入社日',
                ko: '입사일',
              },
              type: 'date',
              admin: {
                date: {
                  pickerAppearance: 'dayAndTime',
                },
              },
            },
            {
              name: 'left_at',
              label: {
                en: 'Left date',
                ja: '退職日',
                ko: '퇴사일',
              },
              type: 'date',
              admin: {
                date: {
                  pickerAppearance: 'dayAndTime',
                },
              },
            },
            {
              name: 'employment_status',
              type: 'select',
              label: {
                en: 'Employment status',
                ja: '雇用状態',
                ko: '고용 상태',
              },
              required: true,
              defaultValue: 'active',
              options: [
                {
                  label: { en: 'Active', ja: '在職中', ko: '재직중' },
                  value: 'active',
                },
                {
                  label: { en: 'Probation', ja: '試用期間', ko: '수습중' },
                  value: 'probation',
                },
                {
                  label: { en: 'Vacation', ja: '休暇', ko: '휴가' },
                  value: 'vacation',
                },
                {
                  label: { en: 'Business Trip', ja: '出張中', ko: '출장중' },
                  value: 'business_trip',
                },
                {
                  label: {
                    en: 'Parental Leave',
                    ja: '育児休暇',
                    ko: '육아휴가',
                  },
                  value: 'parental_leave',
                },
                {
                  label: { en: 'Maternity Leave', ja: '産休', ko: '출산휴가' },
                  value: 'maternity_leave',
                },

                {
                  label: { en: 'Resigned', ja: '退職', ko: '퇴사' },
                  value: 'resigned',
                },
              ],
            },
            {
              name: 'note',
              label: {
                en: 'Note',
                ja: 'メモ',
                ko: '메모',
              },
              type: 'textarea',
            },
          ],
        },
      ],
    },
  ],
}
