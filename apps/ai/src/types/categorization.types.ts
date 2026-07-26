export type StoreRef = {
  store_id?: string | null
  tabelog_store_id?: string | null
}

export type LocalizedText = {
  en?: string | null
  ja?: string | null
  ko?: string | null
}

export type StoreAddress = {
  address_country?: string | null
  address_locality?: string | null
  address_region?: string | null
  postal_code?: string | null
  street_address?: string | null
}

export type StorePayload = {
  address?:
    | {
        en?: StoreAddress | null
        ja?: StoreAddress | null
        ko?: StoreAddress | null
      }
    | null
  avg_price?: number | null
  descript?: LocalizedText | null
  genres?: string[] | null
  name?: LocalizedText | null
  price_avg?: string | null
  sub_descript?: LocalizedText | null
  summary?: LocalizedText | null
  tabelog_store_id?: string | null
}

export type MenuPayload = {
  currency?: string | null
  description?: LocalizedText | null
  group_key?: string | null
  is_signature?: boolean | null
  key: string
  order?: number | null
  price_amount?: number | null
  price_text?: string | null
  price_note?: string | null
  thumbnail_url?: string | null
  title?: LocalizedText | null
  type: 'food' | 'party' | 'drink' | 'info'
}

export type MenuGroupPayload = {
  description?: LocalizedText | null
  key: string
  name?: LocalizedText | null
  order?: number | null
  slug?: string | null
}

export type SeatPayload = {
  key: string
  raw_type?: string | null
  type?: string | null
}

export type StoreSeedPayload = {
  store_ref: StoreRef
} & StorePayload

export type MenusSeedPayload = {
  menus: MenuPayload[]
  store_ref: StoreRef
}

export type MenuGroupsSeedPayload = {
  menu_groups: MenuGroupPayload[]
  store_ref: StoreRef
}

export type SeatsSeedPayload = {
  seats: SeatPayload[]
  store_ref: StoreRef
}

export type CategorizationRunOptions = {
  batchSize?: number
  bundleKey?: string
  concurrency?: number
  dryRun?: boolean
  end?: number
  force?: boolean
  provider?: 'localai' | 'openai'
  requestBatchSize?: number
  start?: number
  storeDirNames?: string[]
}

export type CategoryCandidate = {
  full_path?: string
  label: string
  slug: string
}

export type StoreCategorizationOutput = {
  categories: string[]
  confidence?: number | null
  model?: string | null
  reasoning_summary?: string | null
  raw_response?: string | null
  valid_json?: boolean
  store_ref: StoreRef
}

export type StoreLocationCategorizationOutput = {
  categories: string[]
  confidence?: number | null
  model?: string | null
  reasoning_summary?: string | null
  raw_response?: string | null
  valid_json?: boolean
  store_ref: StoreRef
}

export type MenuCategorizationItem = {
  categories: string[]
  confidence?: number | null
  menu_key: string
  menu_kind: 'food' | 'drink' | 'unknown'
  reasoning_summary?: string | null
}

export type MenuCategorizationOutput = {
  menu_categories: MenuCategorizationItem[]
  model?: string | null
  raw_response?: string | null
  valid_json?: boolean
  store_ref: StoreRef
}

export type CategorizationBatchOutput = {
  menu_categories: MenuCategorizationItem[]
  raw_response?: string | null
  store_categories: {
    categories: string[]
    confidence?: number | null
    reasoning_summary?: string | null
  }
  store_location_categories: {
    categories: string[]
    confidence?: number | null
    reasoning_summary?: string | null
  }
  valid_json?: boolean
}

export type SeatCategorizationItem = {
  categories: string[]
  reasoning_summary?: string | null
  seat_key: string
}

export type SeatCategorizationOutput = {
  seat_categories: SeatCategorizationItem[]
  store_ref: StoreRef
}

export type CategorizationSummary = {
  dryRun: boolean
  failed: number
  outputRoot: string
  processed: number
  skipped: number
  stores: number
}

export type BuildStats = {
  rewrittenFields: number
  skippedBlankFields: number
  translatedFields: number
}
