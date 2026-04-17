import type { LocalizedText } from '@repo/types'

export interface CategoryRecord {
  descript?: LocalizedText | null
  full_path?: string | null
  id: string
  parent?: string | null
  slug: string
  title?: LocalizedText | null
}

export interface CategoryUpdateInput {
  descript?: LocalizedText
  id: string
  title?: LocalizedText
}
