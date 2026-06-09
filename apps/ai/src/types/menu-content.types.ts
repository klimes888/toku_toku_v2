import type { LocalizedText } from "@repo/types";

export type StoreRef = {
  store_id?: string | null;
  tabelog_store_id?: string | null;
};

export type MenuPayload = {
  currency?: string | null;
  description?: LocalizedText | null;
  group_key?: string | null;
  is_signature?: boolean | null;
  key: string;
  order: number;
  price_amount?: number | null;
  price_note?: string | null;
  price_text?: string | null;
  thumbnail_url?: string | null;
  title?: LocalizedText | null;
  type: "food" | "party" | "drink" | "info";
};

export type MenuGroupPayload = {
  description?: LocalizedText | null;
  key: string;
  name?: LocalizedText | null;
  order?: number | null;
  slug?: string | null;
};

export type MenusPayload = {
  menus: MenuPayload[];
  store_ref: StoreRef;
};

export type MenuGroupsPayload = {
  menu_groups: MenuGroupPayload[];
  store_ref: StoreRef;
};

export type MenuRewriteInput = {
  description_ja: string;
  group_name_ja: string;
  price_text: string;
  price_amount?: number | null;
  title_ja: string;
  title_is_price_only?: boolean;
  type: "food" | "party" | "drink" | "info";
};

export type MenuGroupRewriteInput = {
  description_ja: string;
  name_ja: string;
};

export type MenuContentRunOptions = {
  batchSize?: number;
  concurrency?: number;
  dryRun?: boolean;
  end?: number;
  force?: boolean;
  provider?: "localai" | "openai";
  requestBatchSize?: number;
  start?: number;
  storeDirNames?: string[];
};

export type RewrittenLocalizedField = {
  en: string;
  ja: string;
  ko: string;
  source_ja: string;
};

export type MenuOutputItem = {
  currency?: string | null;
  description: RewrittenLocalizedField;
  description_has_price?: boolean | null;
  group_key?: string | null;
  is_signature: boolean;
  key: string;
  order: number;
  price_amount?: number | null;
  price_amount_from_text?: number | null;
  price_amount_reasoning?: string | null;
  price_note?: string | null;
  price_text?: string | null;
  price_in_description?: boolean | null;
  price_in_title?: boolean | null;
  thumbnail_url?: string | null;
  title: RewrittenLocalizedField;
  source_type?: "food" | "party" | "drink" | "info" | null;
  type: "food" | "party" | "drink" | "info";
  type_reasoning?: string | null;
  title_has_price?: boolean | null;
};

export type MenuGroupOutputItem = {
  description: RewrittenLocalizedField;
  key: string;
  name: RewrittenLocalizedField;
  order?: number | null;
  slug?: string | null;
};

export type MenuContentMeta = {
  generated_at: string;
  raw_response?: string | null;
  raw_responses?: string[] | null;
  llm_requests?: number;
  rewritten_fields: number;
  rewrite_model: string;
  skipped_blank_fields: number;
  sources: string[];
  valid_json?: boolean;
  translated_fields: number;
  translation_model: string;
};

export type MenuContentBatchGroupInput = {
  description_ja: string;
  key: string;
  name_ja: string;
  order?: number | null;
  slug?: string | null;
}

export type MenuContentBatchMenuInput = {
  currency?: string | null;
  description_ja: string;
  group_key?: string | null;
  is_signature?: boolean | null;
  key: string;
  order: number;
  price_amount?: number | null;
  price_note?: string | null;
  price_text: string;
  thumbnail_url?: string | null;
  title_ja: string;
  type: "food" | "party" | "drink" | "info";
}

export type MenuContentUnifiedBatchGroupInput = {
  description_ja: string;
  key: string;
  kind: "group";
  name_ja: string;
  order?: number | null;
  slug?: string | null;
}

export type MenuContentUnifiedBatchMenuInput = {
  currency?: string | null;
  description_ja: string;
  group_key?: string | null;
  group_name_ja: string;
  is_signature?: boolean | null;
  key: string;
  kind: "menu";
  order: number;
  price_note?: string | null;
  price_text: string;
  thumbnail_url?: string | null;
  title_is_price_only?: boolean;
  title_ja: string;
  type: "food" | "party" | "drink" | "info";
}

export type MenuContentUnifiedBatchInput =
  | MenuContentUnifiedBatchGroupInput
  | MenuContentUnifiedBatchMenuInput

export type MenuContentMenuCategoryItem = {
  categories: string[];
  confidence?: number | null;
  menu_key: string;
  menu_kind: "food" | "drink" | "unknown";
  reasoning_summary?: string | null;
}

export type MenuContentUnifiedBatchOutput = {
  menu_categories: MenuContentMenuCategoryItem[];
  menu_groups: MenuGroupOutputItem[];
  menus: MenuOutputItem[];
  parse_error?: string | null;
  raw_response: string | null;
  valid_json: boolean;
}

export type MenuContentBatchOutput = {
  menu_groups: MenuGroupOutputItem[];
  menus: MenuOutputItem[];
  meta: MenuContentMeta;
  store_ref: StoreRef;
};

export type MenusOutput = {
  menus: MenuOutputItem[];
  meta: MenuContentMeta;
  store_ref: StoreRef;
};

export type MenuGroupsOutput = {
  menu_groups: MenuGroupOutputItem[];
  meta: MenuContentMeta;
  store_ref: StoreRef;
};

export type MenuContentSummary = {
  dryRun: boolean;
  failed: number;
  failureRoot: string;
  llmRequests: number;
  outputRoot: string;
  processed: number;
  skipped: number;
  stores: number;
};
