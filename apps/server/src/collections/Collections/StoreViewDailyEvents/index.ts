import { ExtendCollectType } from '@/collections/shared'

import { COLLECTION_LABELS } from '@/collections/admin-labels'
import { ADMIN_GROUPS } from '@/collections/admin-groups'

export const StoreViewDailyEvents: ExtendCollectType = {
  slug: 'store_view_daily_events',
  labels: COLLECTION_LABELS.store_view_daily_events,
  admin: {
    useAsTitle: 'id',
    group: ADMIN_GROUPS.INTELLIGENCE,
    defaultColumns: ['profile', 'store', 'event_date', 'updatedAt'],
  },
  fields: [
    {
      name: 'profile',
      type: 'relationship',
      relationTo: 'profiles',
      index: true,
    },
    {
      name: 'session_id',
      type: 'text',
      required: true,
      index: true,
    },
    {
      name: 'store',
      type: 'relationship',
      relationTo: 'stores',
      required: true,
      index: true,
    },
    {
      name: 'is_used_calc',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        description: 'feature_users 재계산에 이미 사용했는지 여부',
      },
    },
    {
      name: 'event_date',
      type: 'date',
      required: true,
      index: true,
    },
    {
      name: 'action_metrics',
      type: 'json',
      defaultValue: {
        map_open: { count: 0, triggered_at: [] },
        call_tap: { count: 0, triggered_at: [] },
        official_link_open: { count: 0, triggered_at: [] },
        instagram_open: { count: 0, triggered_at: [] },
        google_open: { count: 0, triggered_at: [] },
        tabelog_open: { count: 0, triggered_at: [] },
        menu_modal_open: { count: 0, triggered_at: [] },
        photo_open: { count: 0, triggered_at: [] },
        review_write_open: { count: 0, triggered_at: [] },
      },
    },
  ],
  indexes: [
    {
      fields: ['session_id', 'store', 'event_date'],
      unique: true,
    },
    {
      fields: ['profile', 'store', 'event_date'],
    },
    {
      fields: ['store', 'event_date'],
    },
  ],
}
