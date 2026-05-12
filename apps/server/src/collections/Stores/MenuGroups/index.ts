import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const MenuGroups: ExtendCollectType = {
  slug: 'menu-groups',
  labels: COLLECTION_LABELS['menu-groups'],
  admin: {
    useAsTitle: 'present_title',
    group: ADMIN_GROUPS.STORES,
    defaultColumns: ['id', 'present_title', 'store', 'order'],
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
    },
    {
      name: 'name',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'present_title',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'json',
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
    },
  ],
}
