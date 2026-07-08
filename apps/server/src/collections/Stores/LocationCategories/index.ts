import { ExtendCollectType } from '@/collections/shared'
import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'
import { locationCategoryEndpoints } from './apis'

export const LocationCategories: ExtendCollectType = {
  slug: 'location-categories',
  tenantWrapper: 'exclude',
  labels: COLLECTION_LABELS['location-categories'],
  admin: {
    useAsTitle: 'slug',
    group: ADMIN_GROUPS.TAXONOMY,
    defaultColumns: ['slug', 'kind', 'level', 'parent', 'order', 'is_active'],
  },
  access: {
    read: () => true,
    create: () => false,
    update: () => true,
    delete: () => false,
  },
  endpoints: locationCategoryEndpoints,
  fields: [
    {
      name: 'title',
      type: 'json',
      required: true,
      defaultValue: {
        en: '',
        ja: '',
        ko: '',
      },
    },
    {
      name: 'descript',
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
      unique: true,
    },
    {
      name: 'full_path',
      type: 'text',
      unique: true,
    },
    {
      name: 'kind',
      type: 'select',
      required: true,
      defaultValue: 'area',
      options: [
        { label: 'Root', value: 'root' },
        { label: 'Country', value: 'country' },
        { label: 'Prefecture', value: 'prefecture' },
        { label: 'City', value: 'city' },
        { label: 'Ward', value: 'ward' },
        { label: 'District', value: 'district' },
        { label: 'Chome', value: 'chome' },
        { label: 'Area', value: 'area' },
      ],
    },
    {
      name: 'level',
      type: 'number',
      required: true,
      defaultValue: 0,
      admin: {
        description: 'Display depth in the location tree.',
      },
    },
    {
      name: 'parent',
      type: 'relationship',
      relationTo: 'location-categories',
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
    },
    {
      name: 'is_active',
      type: 'checkbox',
    },
    {
      name: 'icon',
      type: 'text',
    },
  ],
}
