import { ExtendCollectType } from '@/collections/shared'

export const MenuGroups: ExtendCollectType = {
  slug: 'menu-groups',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'store', 'order'],
  },
  fields: [
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
    },
    {
      name: 'name',
      type: 'text',
      required: true,
    },
    {
      name: 'description',
      type: 'json',
    },
    {
      name: 'order',
      type: 'number',
      defaultValue: 0,
    },
  ],
}
