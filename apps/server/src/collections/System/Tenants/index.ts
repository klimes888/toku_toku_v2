import { ExtendCollectType } from '@/collections/shared'

export const Tenants: ExtendCollectType = {
  slug: 'tenants',
  admin: {
    useAsTitle: 'name',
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
