import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const Tenants: ExtendCollectType = {
  slug: 'tenants',
  labels: COLLECTION_LABELS.tenants,
  admin: {
    useAsTitle: 'present_title',
    group: ADMIN_GROUPS.ACCESS,
  },
  bootstrap: true,
  access: {
    read: () => true,
  },
  fields: [
    {
      name: 'tenant_id',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'present_title',
      type: 'text',
      required: true,
      defaultValue: '',
    },
    {
      name: 'name',
      type: 'json',
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
    },
    {
      name: 'descript',
      type: 'text',
    },
  ],
}
