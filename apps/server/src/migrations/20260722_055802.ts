import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_permissions_resource" AS ENUM('roles', 'access_grants', 'stores', 'menus', 'menu-groups', 'reviews', 'images', 'staff-profiles', 'feature_tags', 'popular-times', 'store_opening_hours', 'store_special_hours', 'store_price_range', 'ratings', 'payments', 'seats');
  CREATE TYPE "public"."enum_permissions_action" AS ENUM('read', 'create', 'update', 'delete', 'admin_ui_access');
  CREATE TYPE "public"."enum_permissions_scope_support" AS ENUM('tenant', 'store', 'both');
  CREATE TYPE "public"."enum_roles_scope_type" AS ENUM('tenant', 'store');
  CREATE TYPE "public"."enum_roles_authority_level" AS ENUM('owner', 'admin', 'manager', 'viewer');
  CREATE TYPE "public"."enum_roles_status" AS ENUM('active', 'disabled');
  CREATE TYPE "public"."enum_access_grants_status" AS ENUM('active', 'invited', 'disabled');
  CREATE TYPE "public"."enum_stores_rating_summaries_service_type" AS ENUM('tabelog', 'google');
  CREATE TYPE "public"."enum_users_global_roles" AS ENUM('system_owner', 'system_admin', 'system_operator');
  CREATE TYPE "public"."enum_users_auth_provider" AS ENUM('local', 'google');
  CREATE TYPE "public"."enum_users_account_type" AS ENUM('system', 'staff', 'consumer');
  CREATE TYPE "public"."enum_users_account_status" AS ENUM('active', 'restricted', 'suspended', 'banned');
  CREATE TYPE "public"."enum_users_membership_level" AS ENUM('member', 'verified', 'premium');
  CREATE TYPE "public"."enum_reviews_status" AS ENUM('published', 'pending', 'hidden', 'deleted');
  CREATE TYPE "public"."enum_reviews_reason" AS ENUM('none', 'user', 'store', 'system', 'report');
  CREATE TYPE "public"."enum_ranking_segments_type" AS ENUM('gender', 'taste', 'global', 'custom');
  CREATE TYPE "public"."enum_images_type" AS ENUM('thumbnail', 'gallery', 'review', 'menu', 'profile', 'seats', 'staff-profile');
  CREATE TYPE "public"."enum_images_source_type" AS ENUM('crawler', 'user', 'admin');
  CREATE TYPE "public"."enum_images_status" AS ENUM('public', 'private', 'hidden');
  CREATE TYPE "public"."enum_profiles_occupation" AS ENUM('office', 'student', 'search');
  CREATE TYPE "public"."enum_profiles_gender" AS ENUM('male', 'female', 'other');
  CREATE TYPE "public"."enum_profiles_country" AS ENUM('kr', 'jp', 'ch', 'etc');
  CREATE TYPE "public"."enum_profiles_language_preference" AS ENUM('ko', 'ja', 'en');
  CREATE TYPE "public"."enum_profiles_mbti_type" AS ENUM('unknown', 'INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP');
  CREATE TYPE "public"."enum_profiles_mbti_variant" AS ENUM('unknown', 'A', 'T');
  CREATE TYPE "public"."enum_profiles_mbti_source" AS ENUM('user', 'survey', 'inferred');
  CREATE TYPE "public"."enum_profiles_relationship_status" AS ENUM('single', 'in_relationship', 'married', 'unknown');
  CREATE TYPE "public"."enum_profiles_visibility" AS ENUM('public', 'private');
  CREATE TYPE "public"."enum_staff_profiles_approval" AS ENUM('approved', 'pending', 'on_hold', 'rejected');
  CREATE TYPE "public"."enum_staff_profiles_employment_status" AS ENUM('active', 'probation', 'vacation', 'business_trip', 'parental_leave', 'maternity_leave', 'resigned');
  CREATE TYPE "public"."enum_menus_type" AS ENUM('food', 'party', 'drink', 'info');
  CREATE TYPE "public"."enum_store_opening_hours_day_of_week" AS ENUM('0', '1', '2', '3', '4', '5', '6', '7', '8', '9');
  CREATE TYPE "public"."enum_seats_type" AS ENUM('table', 'counter', 'room', 'booking', 'private_room', 'digging_kotatsu', 'stand_bar', 'semi_private_room', 'terrace', 'Separation');
  CREATE TYPE "public"."enum_location_categories_kind" AS ENUM('root', 'country', 'prefecture', 'city', 'ward', 'district', 'chome', 'area');
  CREATE TYPE "public"."enum_ratings_type" AS ENUM('total', 'food', 'sevice', 'mood', 'drink', 'cost_performance');
  CREATE TYPE "public"."enum_feature_tags_type" AS ENUM('drink', 'purpose', 'store_type', 'mood', 'age_group', 'budget', 'nationality', 'gender_group', 'companions', 'food', 'accessibility');
  CREATE TYPE "public"."enum_feature_tags_source" AS ENUM('admin', 'ai', 'user', 'system');
  CREATE TYPE "public"."enum_feature_stores_feature_scores_type" AS ENUM('drink', 'purpose', 'store_type', 'mood', 'age_group', 'budget', 'nationality', 'gender_group', 'companions', 'food', 'accessibility');
  CREATE TYPE "public"."enum_feature_stores_status" AS ENUM('draft', 'analyzing', 'analyzed', 'approved', 'rejected', 'failed');
  CREATE TYPE "public"."enum_feature_stores_source" AS ENUM('ai', 'admin', 'system');
  CREATE TYPE "public"."enum_store_mbti_profiles_mbti_type_scores_type" AS ENUM('INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP');
  CREATE TYPE "public"."enum_store_mbti_profiles_axis_reasons_axis" AS ENUM('introversion', 'extraversion', 'intuition', 'sensing', 'thinking', 'feeling', 'perceiving', 'judging', 'assertive', 'turbulent');
  CREATE TYPE "public"."enum_store_mbti_profiles_status" AS ENUM('draft', 'analyzing', 'analyzed', 'failed');
  CREATE TYPE "public"."enum_store_mbti_profiles_source" AS ENUM('ai', 'admin', 'system');
  CREATE TYPE "public"."enum_feature_users_feature_scores_type" AS ENUM('drink', 'purpose', 'store_type', 'mood', 'age_group', 'budget', 'nationality', 'gender_group', 'companions', 'food', 'accessibility');
  CREATE TYPE "public"."enum_feature_users_status" AS ENUM('draft', 'active', 'needs_update');
  CREATE TYPE "public"."enum_feature_survey_definitions_type" AS ENUM('onboarding_preference', 'supplemental_preference', 'post_visit_evaluation', 'recommendation_feedback');
  CREATE TYPE "public"."enum_feature_survey_definitions_status" AS ENUM('draft', 'published', 'ended', 'archived');
  CREATE TYPE "public"."enum_feature_survey_definitions_question_selection_mode" AS ENUM('fixed', 'random');
  CREATE TYPE "public"."enum_feature_survey_definitions_reexposure_policy" AS ENUM('once', 'until_completed', 'after_days', 'always', 'manual');
  CREATE TYPE "public"."enum_feature_survey_questions_options_feature_mappings_type" AS ENUM('drink', 'purpose', 'store_type', 'mood', 'age_group', 'budget', 'nationality', 'gender_group', 'companions', 'food', 'accessibility');
  CREATE TYPE "public"."enum_feature_survey_questions_options_visual_type" AS ENUM('text', 'photo', 'illustration', 'icon', 'logo', 'emoji');
  CREATE TYPE "public"."enum_feature_survey_questions_options_accent_theme" AS ENUM('default', 'warm', 'cool', 'natural', 'dark', 'premium');
  CREATE TYPE "public"."enum_feature_survey_questions_question_type" AS ENUM('single_choice', 'multiple_choice', 'binary_choice', 'score_choice', 'ranking_choice');
  CREATE TYPE "public"."enum_feature_survey_questions_layout_type" AS ENUM('grid', 'list', 'binary_split', 'horizontal_scroll');
  CREATE TYPE "public"."enum_maps_type" AS ENUM('drink', 'purpose', 'store_type', 'mood', 'age_group', 'budget', 'nationality', 'gender_group', 'companions', 'food', 'accessibility');
  CREATE TYPE "public"."enum_maps_total_type" AS ENUM('drink', 'purpose', 'store_type', 'mood', 'age_group', 'budget', 'nationality', 'gender_group', 'companions', 'food', 'accessibility');
  CREATE TYPE "public"."enum_feature_survey_responses_status" AS ENUM('in_progress', 'completed', 'skipped');
  CREATE TYPE "public"."enum_feature_survey_responses_source" AS ENUM('signup', 'onboarding_gate', 'preference_prompt', 'profile_edit', 'post_visit', 'recommendation_feedback', 'admin', 'system');
  CREATE TYPE "public"."enum_feature_survey_responses_locale" AS ENUM('ko', 'ja', 'en');
  CREATE TYPE "public"."enum_feature_survey_responses_feature_user_sync_status" AS ENUM('idle', 'pending', 'applied', 'failed');
  CREATE TYPE "public"."enum_auth_tokens_type" AS ENUM('otp', 'email_verification', 'password_reset', 'login', 'other');
  CREATE TYPE "public"."enum_store_view_events_last_visibility_state" AS ENUM('visible', 'hidden', 'blurred');
  CREATE TYPE "public"."enum_store_view_daily_stats_unique_key_strategy" AS ENUM('profile_or_session', 'session_only', 'profile_only', 'visit_id');
  CREATE TYPE "public"."enum_store_view_daily_stats_stat_bucket_basis" AS ENUM('visit_started_at', 'last_active_at');
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'recalculateFeatureUsers', 'aggregateStoreViewDailyStats', 'calculatePopularityRankings');
  CREATE TYPE "public"."enum_payload_jobs_log_state" AS ENUM('failed', 'succeeded');
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'recalculateFeatureUsers', 'aggregateStoreViewDailyStats', 'calculatePopularityRankings');
  CREATE TABLE "permissions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"resource" "enum_permissions_resource" NOT NULL,
  	"action" "enum_permissions_action" NOT NULL,
  	"label" varchar NOT NULL,
  	"scope_support" "enum_permissions_scope_support" NOT NULL,
  	"is_system_managed" boolean DEFAULT true NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "roles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"label" varchar NOT NULL,
  	"scope_type" "enum_roles_scope_type" NOT NULL,
  	"authority_level" "enum_roles_authority_level" NOT NULL,
  	"rank" numeric NOT NULL,
  	"status" "enum_roles_status" DEFAULT 'active' NOT NULL,
  	"is_system_template" boolean DEFAULT false NOT NULL,
  	"tenant_id" integer,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "roles_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"permissions_id" integer
  );
  
  CREATE TABLE "tenants" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"present_title" varchar DEFAULT '' NOT NULL,
  	"name" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"slug" varchar NOT NULL,
  	"descript" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "access_grants" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer NOT NULL,
  	"user_id" integer NOT NULL,
  	"role_id" integer NOT NULL,
  	"status" "enum_access_grants_status" DEFAULT 'active' NOT NULL,
  	"store_id" integer,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stores_rating_summaries" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"service_type" "enum_stores_rating_summaries_service_type" NOT NULL,
  	"service_url" varchar NOT NULL,
  	"notice" jsonb DEFAULT '[{"ko":[],"ja":[],"en":[]}]'::jsonb,
  	"review_count" numeric DEFAULT 0,
  	"rating" numeric DEFAULT 0
  );
  
  CREATE TABLE "stores" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"present_title" varchar DEFAULT '' NOT NULL,
  	"slug" varchar NOT NULL,
  	"name" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"descript" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"sub_descript" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"search_token" jsonb DEFAULT '{"en":[],"ja":[],"ko":[]}'::jsonb NOT NULL,
  	"search_text" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"summary" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"notice" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"address" jsonb DEFAULT '{"en":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""},"ja":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""},"ko":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""}}'::jsonb NOT NULL,
  	"lat" varchar NOT NULL,
  	"is_closed" boolean,
  	"lng" varchar NOT NULL,
  	"price_avg" varchar,
  	"avg_price" numeric,
  	"google_place_id" varchar,
  	"tabelog_store_id" varchar,
  	"telephone" varchar,
  	"opened_date" timestamp(3) with time zone,
  	"review_rating_snapshot" jsonb,
  	"rating" numeric DEFAULT 0,
  	"sns" jsonb DEFAULT '{"instagram":""}'::jsonb,
  	"is_izakaya" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stores_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"genres_id" integer,
  	"images_id" integer,
  	"categories_id" integer,
  	"location_categories_id" integer,
  	"payments_id" integer,
  	"tags_id" integer
  );
  
  CREATE TABLE "users_global_roles" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_users_global_roles",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"auth_provider" "enum_users_auth_provider" DEFAULT 'local',
  	"google_sub" varchar,
  	"google_email" varchar,
  	"email_verified" boolean DEFAULT false,
  	"account_type" "enum_users_account_type" DEFAULT 'consumer' NOT NULL,
  	"account_status" "enum_users_account_status" DEFAULT 'active' NOT NULL,
  	"membership_level" "enum_users_membership_level" DEFAULT 'member' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"enable_a_p_i_key" boolean,
  	"api_key" varchar,
  	"api_key_index" varchar,
  	"email" varchar,
  	"username" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "reviews" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"stores_id" integer NOT NULL,
  	"profiles_id" integer NOT NULL,
  	"ratings_drink" numeric,
  	"ratings_mood" numeric,
  	"ratings_food" numeric,
  	"ratings_cost" numeric,
  	"ratings_overall" numeric,
  	"body" varchar NOT NULL,
  	"average_spend" numeric,
  	"reviewed_at" timestamp(3) with time zone,
  	"like_count" numeric DEFAULT 0,
  	"status" "enum_reviews_status" DEFAULT 'published',
  	"reason" "enum_reviews_reason" DEFAULT 'none',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reviews_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"images_id" integer
  );
  
  CREATE TABLE "ranking_segments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"label" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"type" "enum_ranking_segments_type" NOT NULL,
  	"description" varchar,
  	"is_active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_rankings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"segment_id" integer NOT NULL,
  	"store_id" integer NOT NULL,
  	"score" numeric NOT NULL,
  	"rank" numeric NOT NULL,
  	"ai_score" numeric,
  	"user_score" numeric,
  	"ai_weight" numeric,
  	"user_weight" numeric,
  	"lookback_days" numeric,
  	"trend_ratio" numeric,
  	"trend_direction" varchar,
  	"trend_consecutive_growth_days" numeric,
  	"trend_spike_detected" boolean DEFAULT false,
  	"trend_recent_7d_avg" numeric,
  	"trend_prev_7d_avg" numeric,
  	"calculated_at" timestamp(3) with time zone,
  	"meta" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "popularity_analytics" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"store_id" integer NOT NULL,
  	"quantitative_scores" jsonb NOT NULL,
  	"quantitative_total" numeric NOT NULL,
  	"qualitative_analysis" jsonb NOT NULL,
  	"qualitative_total" numeric NOT NULL,
  	"segment_scores" jsonb NOT NULL,
  	"meta" jsonb NOT NULL,
  	"calculated_at" timestamp(3) with time zone NOT NULL,
  	"merged_at" timestamp(3) with time zone,
  	"is_published" boolean DEFAULT false,
  	"is_used_calc" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "popular_times" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"day_of_week" numeric NOT NULL,
  	"hour" numeric NOT NULL,
  	"occupancy_percent" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "images" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"type" "enum_images_type" NOT NULL,
  	"order" numeric DEFAULT 0,
  	"caption" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"source" varchar,
  	"source_type" "enum_images_source_type",
  	"status" "enum_images_status",
  	"is_tumbnail" boolean,
  	"prefix" varchar DEFAULT '',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_thumbnail_url" varchar,
  	"sizes_thumbnail_width" numeric,
  	"sizes_thumbnail_height" numeric,
  	"sizes_thumbnail_mime_type" varchar,
  	"sizes_thumbnail_filesize" numeric,
  	"sizes_thumbnail_filename" varchar,
  	"sizes_small_url" varchar,
  	"sizes_small_width" numeric,
  	"sizes_small_height" numeric,
  	"sizes_small_mime_type" varchar,
  	"sizes_small_filesize" numeric,
  	"sizes_small_filename" varchar,
  	"sizes_large_url" varchar,
  	"sizes_large_width" numeric,
  	"sizes_large_height" numeric,
  	"sizes_large_mime_type" varchar,
  	"sizes_large_filesize" numeric,
  	"sizes_large_filename" varchar,
  	"sizes_xlarge_url" varchar,
  	"sizes_xlarge_width" numeric,
  	"sizes_xlarge_height" numeric,
  	"sizes_xlarge_mime_type" varchar,
  	"sizes_xlarge_filesize" numeric,
  	"sizes_xlarge_filename" varchar
  );
  
  CREATE TABLE "images_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"stores_id" integer,
  	"reviews_id" integer,
  	"profiles_id" integer,
  	"menus_id" integer,
  	"seats_id" integer
  );
  
  CREATE TABLE "profiles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"user_id" integer NOT NULL,
  	"thumbnail_id" integer,
  	"nickname" varchar NOT NULL,
  	"occupation" "enum_profiles_occupation",
  	"gender" "enum_profiles_gender",
  	"age" numeric,
  	"country" "enum_profiles_country" DEFAULT 'etc',
  	"language_preference" "enum_profiles_language_preference" DEFAULT 'ko',
  	"mbti_type" "enum_profiles_mbti_type" DEFAULT 'unknown',
  	"mbti_variant" "enum_profiles_mbti_variant" DEFAULT 'unknown',
  	"mbti_axes_introversion" numeric,
  	"mbti_axes_extraversion" numeric,
  	"mbti_axes_intuition" numeric,
  	"mbti_axes_sensing" numeric,
  	"mbti_axes_thinking" numeric,
  	"mbti_axes_feeling" numeric,
  	"mbti_axes_perceiving" numeric,
  	"mbti_axes_judging" numeric,
  	"mbti_axes_assertive" numeric,
  	"mbti_axes_turbulent" numeric,
  	"mbti_source" "enum_profiles_mbti_source",
  	"mbti_updated_at" timestamp(3) with time zone,
  	"preference_cards" jsonb DEFAULT '[]'::jsonb,
  	"relationship_status" "enum_profiles_relationship_status" DEFAULT 'unknown',
  	"visibility" "enum_profiles_visibility" DEFAULT 'public',
  	"last_active_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "staff_profiles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"approval" "enum_staff_profiles_approval" DEFAULT 'pending' NOT NULL,
  	"update_at" timestamp(3) with time zone,
  	"memo" varchar,
  	"inquire_memo" varchar,
  	"approved_by_id" integer,
  	"user_id" integer NOT NULL,
  	"tenant_id" integer NOT NULL,
  	"primary_store_id" integer,
  	"thumbnail_id" integer,
  	"full_name" varchar NOT NULL,
  	"display_name" varchar,
  	"family_name" varchar,
  	"birth_date" timestamp(3) with time zone,
  	"address" varchar,
  	"phone" varchar,
  	"company_phone" varchar,
  	"hired_at" timestamp(3) with time zone,
  	"left_at" timestamp(3) with time zone,
  	"employment_status" "enum_staff_profiles_employment_status" DEFAULT 'active' NOT NULL,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "menu_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"slug" varchar NOT NULL,
  	"name" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"present_title" varchar NOT NULL,
  	"description" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "menus" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"group_id" integer,
  	"type" "enum_menus_type" DEFAULT 'food' NOT NULL,
  	"slug" varchar NOT NULL,
  	"present_title" varchar NOT NULL,
  	"title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"description" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"price_amount" numeric,
  	"price_text" varchar,
  	"currency" varchar DEFAULT 'JPY' NOT NULL,
  	"price_note" varchar,
  	"is_signature" boolean DEFAULT false,
  	"is_popular" boolean DEFAULT false,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "menus_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"images_id" integer,
  	"categories_id" integer
  );
  
  CREATE TABLE "store_price_range" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"price_level" numeric NOT NULL,
  	"min_price" numeric,
  	"max_price" numeric,
  	"vote" numeric DEFAULT 0,
  	"order" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "genres" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"descript" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"slug" varchar NOT NULL,
  	"categories_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar,
  	"type" varchar NOT NULL,
  	"descript" varchar,
  	"value" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_opening_hours" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"day_of_week" "enum_store_opening_hours_day_of_week" NOT NULL,
  	"present_title" varchar DEFAULT '' NOT NULL,
  	"open_time" timestamp(3) with time zone,
  	"close_time" timestamp(3) with time zone,
  	"closed" boolean,
  	"last_order" jsonb DEFAULT '{"food":"","drink":""}'::jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_special_hours" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"day_of_week" numeric,
  	"open_time" timestamp(3) with time zone,
  	"close_time" timestamp(3) with time zone,
  	"closed" boolean,
  	"last_order" timestamp(3) with time zone,
  	"store_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "seats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"present_title" varchar NOT NULL,
  	"type" "enum_seats_type" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "seats_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"images_id" integer,
  	"categories_id" integer
  );
  
  CREATE TABLE "categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"descript" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"slug" varchar NOT NULL,
  	"full_path" varchar,
  	"parent_id" integer,
  	"order" numeric DEFAULT 0,
  	"is_active" boolean,
  	"icon" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "location_categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"descript" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"slug" varchar NOT NULL,
  	"full_path" varchar,
  	"kind" "enum_location_categories_kind" DEFAULT 'area' NOT NULL,
  	"level" numeric DEFAULT 0 NOT NULL,
  	"parent_id" integer,
  	"order" numeric DEFAULT 0,
  	"is_active" boolean,
  	"icon" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ratings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"type" "enum_ratings_type" NOT NULL,
  	"ratings" numeric DEFAULT 0 NOT NULL,
  	"vote_count" numeric DEFAULT 0,
  	"section" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "feature_tags" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum_feature_tags_type" NOT NULL,
  	"value" varchar DEFAULT 'beer',
  	"score" numeric DEFAULT 0,
  	"negative_score" numeric DEFAULT 0,
  	"confidence_score" numeric DEFAULT 1,
  	"weight" numeric DEFAULT 1,
  	"source" "enum_feature_tags_source" DEFAULT 'system' NOT NULL,
  	"reason" varchar,
  	"evidence" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "feature_tags_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"stores_id" integer,
  	"profiles_id" integer
  );
  
  CREATE TABLE "feature_stores_feature_scores" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_feature_stores_feature_scores_type" NOT NULL,
  	"value" varchar NOT NULL,
  	"score" numeric DEFAULT 0 NOT NULL,
  	"popularity_score" numeric DEFAULT 0,
  	"quality_score" numeric DEFAULT 0,
  	"confidence_score" numeric DEFAULT 0,
  	"reason" varchar,
  	"evidence" jsonb
  );
  
  CREATE TABLE "feature_stores_strong_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"label" jsonb DEFAULT '{"ko":"","ja":"","en":""}'::jsonb,
  	"score" numeric DEFAULT 0
  );
  
  CREATE TABLE "feature_stores_weak_features" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"reason" varchar
  );
  
  CREATE TABLE "feature_stores" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"status" "enum_feature_stores_status" DEFAULT 'draft' NOT NULL,
  	"source" "enum_feature_stores_source" DEFAULT 'ai' NOT NULL,
  	"model_name" varchar,
  	"overall_score" numeric DEFAULT 0,
  	"confidence_score" numeric DEFAULT 0,
  	"summary" jsonb DEFAULT '{"ko":"","ja":"","en":""}'::jsonb,
  	"recommendation_copy" jsonb DEFAULT '{"ko":"","ja":"","en":""}'::jsonb,
  	"match_vector" jsonb DEFAULT '{}'::jsonb,
  	"input_snapshot" jsonb,
  	"raw_ai_response" jsonb,
  	"error_message" varchar,
  	"analyzed_at" timestamp(3) with time zone,
  	"approved_at" timestamp(3) with time zone,
  	"review_stats" jsonb DEFAULT '{"total_review_count":0,"analyzed_review_count":0,"language_counts":{},"positive_ratio":0}'::jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_mbti_profiles_mbti_type_scores" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_store_mbti_profiles_mbti_type_scores_type" NOT NULL,
  	"score" numeric DEFAULT 0 NOT NULL,
  	"confidence_score" numeric DEFAULT 0,
  	"reason" jsonb DEFAULT '{"ko":"","ja":"","en":""}'::jsonb
  );
  
  CREATE TABLE "store_mbti_profiles_axis_reasons" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"axis" "enum_store_mbti_profiles_axis_reasons_axis" NOT NULL,
  	"score" numeric DEFAULT 0,
  	"reason" jsonb DEFAULT '{"ko":"","ja":"","en":""}'::jsonb
  );
  
  CREATE TABLE "store_mbti_profiles" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"status" "enum_store_mbti_profiles_status" DEFAULT 'draft' NOT NULL,
  	"source" "enum_store_mbti_profiles_source" DEFAULT 'ai' NOT NULL,
  	"model_name" varchar,
  	"preferred_axes_introversion" numeric,
  	"preferred_axes_extraversion" numeric,
  	"preferred_axes_intuition" numeric,
  	"preferred_axes_sensing" numeric,
  	"preferred_axes_thinking" numeric,
  	"preferred_axes_feeling" numeric,
  	"preferred_axes_perceiving" numeric,
  	"preferred_axes_judging" numeric,
  	"preferred_axes_assertive" numeric,
  	"preferred_axes_turbulent" numeric,
  	"summary" jsonb DEFAULT '{"ko":"","ja":"","en":""}'::jsonb,
  	"confidence_score" numeric DEFAULT 0,
  	"evidence" jsonb,
  	"input_snapshot" jsonb,
  	"raw_ai_response" jsonb,
  	"error_message" varchar,
  	"last_calculated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "review_likes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"reviews_id" integer NOT NULL,
  	"profile_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_likes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"stores_id" integer NOT NULL,
  	"profile_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "feature_users_feature_scores" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_feature_users_feature_scores_type" NOT NULL,
  	"value" varchar NOT NULL,
  	"score" numeric DEFAULT 0 NOT NULL,
  	"negative_score" numeric DEFAULT 0,
  	"confidence_score" numeric DEFAULT 0,
  	"source" varchar,
  	"weight" numeric DEFAULT 1,
  	"reason" varchar
  );
  
  CREATE TABLE "feature_users_strong_preferences" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"label" jsonb DEFAULT '{"ko":"","ja":"","en":""}'::jsonb,
  	"score" numeric DEFAULT 0
  );
  
  CREATE TABLE "feature_users_weak_preferences" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"reason" varchar
  );
  
  CREATE TABLE "feature_users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"profile_id" integer NOT NULL,
  	"status" "enum_feature_users_status" DEFAULT 'draft' NOT NULL,
  	"preference_completeness" numeric DEFAULT 0,
  	"match_vector" jsonb DEFAULT '{}'::jsonb,
  	"confidence_score" numeric DEFAULT 0,
  	"summary" jsonb DEFAULT '{"ko":"","ja":"","en":""}'::jsonb,
  	"last_calculated_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "feature_survey_definitions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"survey_key" varchar NOT NULL,
  	"type" "enum_feature_survey_definitions_type" NOT NULL,
  	"version" numeric DEFAULT 1 NOT NULL,
  	"title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"description" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"estimated_minutes" numeric DEFAULT 1,
  	"show_progress" boolean DEFAULT true,
  	"completion_title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"completion_description" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"status" "enum_feature_survey_definitions_status" DEFAULT 'draft' NOT NULL,
  	"current_active" boolean DEFAULT false,
  	"min_answer_count" numeric DEFAULT 3 NOT NULL,
  	"min_feature_count" numeric DEFAULT 3 NOT NULL,
  	"min_feature_type_count" numeric DEFAULT 3 NOT NULL,
  	"question_selection_mode" "enum_feature_survey_definitions_question_selection_mode" DEFAULT 'fixed' NOT NULL,
  	"max_display_questions" numeric DEFAULT 6,
  	"allow_skip" boolean DEFAULT true,
  	"allow_resume" boolean DEFAULT true,
  	"reexposure_policy" "enum_feature_survey_definitions_reexposure_policy" DEFAULT 'once' NOT NULL,
  	"reexpose_after_days" numeric,
  	"exposure_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "feature_survey_questions_options_feature_mappings" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_feature_survey_questions_options_feature_mappings_type" NOT NULL,
  	"value" varchar NOT NULL,
  	"score" numeric DEFAULT 0 NOT NULL,
  	"negative_score" numeric DEFAULT 0,
  	"confidence_score" numeric DEFAULT 0.9,
  	"weight" numeric DEFAULT 1,
  	"reason" varchar
  );
  
  CREATE TABLE "feature_survey_questions_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"description" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"visual_type" "enum_feature_survey_questions_options_visual_type" DEFAULT 'text' NOT NULL,
  	"images_id" integer,
  	"media_alt" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"icon_key" varchar,
  	"emoji" varchar,
  	"accent_theme" "enum_feature_survey_questions_options_accent_theme" DEFAULT 'default',
  	"is_active" boolean DEFAULT true,
  	"order" numeric DEFAULT 0
  );
  
  CREATE TABLE "feature_survey_questions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"survey_id" integer NOT NULL,
  	"key" varchar NOT NULL,
  	"survey_question_key" varchar NOT NULL,
  	"title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"description" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"question_type" "enum_feature_survey_questions_question_type" NOT NULL,
  	"layout_type" "enum_feature_survey_questions_layout_type" DEFAULT 'grid' NOT NULL,
  	"mobile_columns" numeric DEFAULT 2,
  	"desktop_columns" numeric DEFAULT 3,
  	"auto_advance" boolean DEFAULT false,
  	"required" boolean DEFAULT false,
  	"is_random_candidate" boolean DEFAULT false,
  	"priority" numeric DEFAULT 0,
  	"order" numeric DEFAULT 0,
  	"min_select_count" numeric DEFAULT 1,
  	"max_select_count" numeric DEFAULT 1,
  	"is_active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "shown_qs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question_id" integer NOT NULL,
  	"question_key" varchar NOT NULL,
  	"question_title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"question_type" varchar NOT NULL,
  	"required" boolean DEFAULT false,
  	"is_randomized" boolean DEFAULT false,
  	"priority" numeric DEFAULT 0,
  	"order" numeric DEFAULT 0
  );
  
  CREATE TABLE "opt_keys" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL
  );
  
  CREATE TABLE "maps" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_maps_type" NOT NULL,
  	"value" varchar NOT NULL,
  	"score" numeric DEFAULT 0 NOT NULL,
  	"negative_score" numeric DEFAULT 0,
  	"confidence_score" numeric DEFAULT 0.9,
  	"weight" numeric DEFAULT 1,
  	"reason" varchar
  );
  
  CREATE TABLE "ans" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question_id" integer NOT NULL,
  	"question_key" varchar,
  	"question_title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"question_type" varchar,
  	"selected_options_snapshot" jsonb DEFAULT '[]'::jsonb,
  	"answer_payload" jsonb DEFAULT '{}'::jsonb
  );
  
  CREATE TABLE "maps_total" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_maps_total_type" NOT NULL,
  	"value" varchar NOT NULL,
  	"score" numeric DEFAULT 0 NOT NULL,
  	"negative_score" numeric DEFAULT 0,
  	"confidence_score" numeric DEFAULT 0.9,
  	"weight" numeric DEFAULT 1,
  	"reason" varchar
  );
  
  CREATE TABLE "feature_survey_responses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"profile_id" integer NOT NULL,
  	"survey_id" integer NOT NULL,
  	"survey_type" varchar NOT NULL,
  	"survey_version" numeric NOT NULL,
  	"survey_key" varchar NOT NULL,
  	"status" "enum_feature_survey_responses_status" DEFAULT 'in_progress' NOT NULL,
  	"source" "enum_feature_survey_responses_source" DEFAULT 'system' NOT NULL,
  	"locale" "enum_feature_survey_responses_locale" DEFAULT 'ko' NOT NULL,
  	"responded_question_count" numeric DEFAULT 0,
  	"presented_question_count" numeric DEFAULT 0,
  	"generated_feature_count" numeric DEFAULT 0,
  	"generated_feature_type_count" numeric DEFAULT 0,
  	"feature_user_sync_status" "enum_feature_survey_responses_feature_user_sync_status" DEFAULT 'idle' NOT NULL,
  	"started_at" timestamp(3) with time zone,
  	"last_answered_at" timestamp(3) with time zone,
  	"completed_at" timestamp(3) with time zone,
  	"skipped_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "auth_tokens" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum_auth_tokens_type" NOT NULL,
  	"purpose" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"user_id" integer NOT NULL,
  	"token" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"used_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_view_events" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"visit_id" varchar NOT NULL,
  	"profile_id" integer,
  	"session_id" varchar NOT NULL,
  	"store_id" integer NOT NULL,
  	"visit_started_at" timestamp(3) with time zone NOT NULL,
  	"last_active_at" timestamp(3) with time zone NOT NULL,
  	"dwell_seconds" numeric DEFAULT 0 NOT NULL,
  	"flush_count" numeric DEFAULT 0 NOT NULL,
  	"is_used_calc" boolean DEFAULT false NOT NULL,
  	"last_visibility_state" "enum_store_view_events_last_visibility_state",
  	"tab_interactions" jsonb DEFAULT '{"details":[],"menu":[],"review":[],"photo":[],"map":[]}'::jsonb,
  	"content_interactions" jsonb DEFAULT '{"call_tap":[],"external_link_open":[],"review_write_open":[],"store_open":[],"review_like":[],"review_open":[],"menu_detail_view":[],"menu_like":[],"photo_open":[],"map_open":[]}'::jsonb,
  	"metadata" jsonb DEFAULT '{}'::jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_view_daily_stats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"stat_date" timestamp(3) with time zone NOT NULL,
  	"view_count" numeric DEFAULT 0 NOT NULL,
  	"unique_view_count" numeric DEFAULT 0 NOT NULL,
  	"engagement_count" numeric DEFAULT 0 NOT NULL,
  	"call_tap_count" numeric DEFAULT 0 NOT NULL,
  	"external_link_open_count" numeric DEFAULT 0 NOT NULL,
  	"review_write_open_count" numeric DEFAULT 0 NOT NULL,
  	"detail_open_count" numeric DEFAULT 0 NOT NULL,
  	"menu_open_count" numeric DEFAULT 0 NOT NULL,
  	"review_open_count" numeric DEFAULT 0 NOT NULL,
  	"photo_open_count" numeric DEFAULT 0 NOT NULL,
  	"map_open_count" numeric DEFAULT 0 NOT NULL,
  	"review_content_open_count" numeric DEFAULT 0 NOT NULL,
  	"review_like_count" numeric DEFAULT 0 NOT NULL,
  	"menu_detail_view_count" numeric DEFAULT 0 NOT NULL,
  	"menu_like_count" numeric DEFAULT 0 NOT NULL,
  	"photo_content_open_count" numeric DEFAULT 0 NOT NULL,
  	"map_content_open_count" numeric DEFAULT 0 NOT NULL,
  	"avg_dwell_seconds" numeric DEFAULT 0 NOT NULL,
  	"max_dwell_seconds" numeric DEFAULT 0 NOT NULL,
  	"last_viewed_at" timestamp(3) with time zone,
  	"unique_key_strategy" "enum_store_view_daily_stats_unique_key_strategy" DEFAULT 'profile_or_session' NOT NULL,
  	"stat_bucket_timezone" varchar DEFAULT 'Asia/Tokyo' NOT NULL,
  	"stat_bucket_basis" "enum_store_view_daily_stats_stat_bucket_basis" DEFAULT 'last_active_at' NOT NULL,
  	"metadata" jsonb DEFAULT '{}'::jsonb,
  	"is_reflected_in_totals" boolean DEFAULT false NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_view_totals" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"last_aggregated_date" timestamp(3) with time zone,
  	"total_view_count" numeric DEFAULT 0 NOT NULL,
  	"total_unique_view_count" numeric DEFAULT 0 NOT NULL,
  	"total_engagement_count" numeric DEFAULT 0 NOT NULL,
  	"total_avg_dwell_seconds" numeric DEFAULT 0 NOT NULL,
  	"recent_7d_view_count" numeric DEFAULT 0 NOT NULL,
  	"recent_7d_unique_view_count" numeric DEFAULT 0 NOT NULL,
  	"recent_30d_view_count" numeric DEFAULT 0 NOT NULL,
  	"recent_30d_unique_view_count" numeric DEFAULT 0 NOT NULL,
  	"recent_7d_engagement_count" numeric DEFAULT 0 NOT NULL,
  	"recent_30d_engagement_count" numeric DEFAULT 0 NOT NULL,
  	"last_viewed_at" timestamp(3) with time zone,
  	"metadata" jsonb DEFAULT '{}'::jsonb,
  	"recent_7d_avg_dwell_seconds" numeric DEFAULT 0 NOT NULL,
  	"recent_30d_avg_dwell_seconds" numeric DEFAULT 0 NOT NULL,
  	"recent_7d_engagement_rate" numeric DEFAULT 0 NOT NULL,
  	"recent_30d_engagement_rate" numeric DEFAULT 0 NOT NULL,
  	"popularity_score" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tags" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"present_title" varchar NOT NULL,
  	"title" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_jobs_log" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"executed_at" timestamp(3) with time zone NOT NULL,
  	"completed_at" timestamp(3) with time zone NOT NULL,
  	"task_slug" "enum_payload_jobs_log_task_slug" NOT NULL,
  	"task_i_d" varchar NOT NULL,
  	"input" jsonb,
  	"output" jsonb,
  	"state" "enum_payload_jobs_log_state" NOT NULL,
  	"error" jsonb
  );
  
  CREATE TABLE "payload_jobs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"input" jsonb,
  	"completed_at" timestamp(3) with time zone,
  	"total_tried" numeric DEFAULT 0,
  	"has_error" boolean DEFAULT false,
  	"error" jsonb,
  	"task_slug" "enum_payload_jobs_task_slug",
  	"queue" varchar DEFAULT 'default',
  	"wait_until" timestamp(3) with time zone,
  	"processing" boolean DEFAULT false,
  	"meta" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"permissions_id" integer,
  	"roles_id" integer,
  	"tenants_id" integer,
  	"access_grants_id" integer,
  	"stores_id" integer,
  	"users_id" integer,
  	"reviews_id" integer,
  	"ranking_segments_id" integer,
  	"store_rankings_id" integer,
  	"popularity_analytics_id" integer,
  	"popular_times_id" integer,
  	"images_id" integer,
  	"profiles_id" integer,
  	"staff_profiles_id" integer,
  	"menu_groups_id" integer,
  	"menus_id" integer,
  	"store_price_range_id" integer,
  	"genres_id" integer,
  	"payments_id" integer,
  	"store_opening_hours_id" integer,
  	"store_special_hours_id" integer,
  	"seats_id" integer,
  	"categories_id" integer,
  	"location_categories_id" integer,
  	"ratings_id" integer,
  	"feature_tags_id" integer,
  	"feature_stores_id" integer,
  	"store_mbti_profiles_id" integer,
  	"review_likes_id" integer,
  	"store_likes_id" integer,
  	"feature_users_id" integer,
  	"feature_survey_definitions_id" integer,
  	"feature_survey_questions_id" integer,
  	"feature_survey_responses_id" integer,
  	"auth_tokens_id" integer,
  	"store_view_events_id" integer,
  	"store_view_daily_stats_id" integer,
  	"store_view_totals_id" integer,
  	"tags_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_jobs_stats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"stats" jsonb,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "roles" ADD CONSTRAINT "roles_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "roles_rels" ADD CONSTRAINT "roles_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "roles_rels" ADD CONSTRAINT "roles_rels_permissions_fk" FOREIGN KEY ("permissions_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stores_rating_summaries" ADD CONSTRAINT "stores_rating_summaries_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_genres_fk" FOREIGN KEY ("genres_id") REFERENCES "public"."genres"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_location_categories_fk" FOREIGN KEY ("location_categories_id") REFERENCES "public"."location_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_payments_fk" FOREIGN KEY ("payments_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_global_roles" ADD CONSTRAINT "users_global_roles_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_stores_id_stores_id_fk" FOREIGN KEY ("stores_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_profiles_id_profiles_id_fk" FOREIGN KEY ("profiles_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reviews_rels" ADD CONSTRAINT "reviews_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reviews_rels" ADD CONSTRAINT "reviews_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_rankings" ADD CONSTRAINT "store_rankings_segment_id_ranking_segments_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."ranking_segments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_rankings" ADD CONSTRAINT "store_rankings_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "popularity_analytics" ADD CONSTRAINT "popularity_analytics_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "popular_times" ADD CONSTRAINT "popular_times_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_stores_fk" FOREIGN KEY ("stores_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_reviews_fk" FOREIGN KEY ("reviews_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_profiles_fk" FOREIGN KEY ("profiles_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_menus_fk" FOREIGN KEY ("menus_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_seats_fk" FOREIGN KEY ("seats_id") REFERENCES "public"."seats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "profiles" ADD CONSTRAINT "profiles_thumbnail_id_images_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_approved_by_id_users_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_primary_store_id_stores_id_fk" FOREIGN KEY ("primary_store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_thumbnail_id_images_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menu_groups" ADD CONSTRAINT "menu_groups_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus" ADD CONSTRAINT "menus_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus" ADD CONSTRAINT "menus_group_id_menu_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."menu_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_rels" ADD CONSTRAINT "menus_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus_rels" ADD CONSTRAINT "menus_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus_rels" ADD CONSTRAINT "menus_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_price_range" ADD CONSTRAINT "store_price_range_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "genres" ADD CONSTRAINT "genres_categories_id_categories_id_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_opening_hours" ADD CONSTRAINT "store_opening_hours_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_special_hours" ADD CONSTRAINT "store_special_hours_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seats" ADD CONSTRAINT "seats_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "seats_rels" ADD CONSTRAINT "seats_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."seats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seats_rels" ADD CONSTRAINT "seats_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seats_rels" ADD CONSTRAINT "seats_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "location_categories" ADD CONSTRAINT "location_categories_parent_id_location_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."location_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ratings" ADD CONSTRAINT "ratings_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "feature_tags_rels" ADD CONSTRAINT "feature_tags_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."feature_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_tags_rels" ADD CONSTRAINT "feature_tags_rels_stores_fk" FOREIGN KEY ("stores_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_tags_rels" ADD CONSTRAINT "feature_tags_rels_profiles_fk" FOREIGN KEY ("profiles_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_stores_feature_scores" ADD CONSTRAINT "feature_stores_feature_scores_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_stores_strong_features" ADD CONSTRAINT "feature_stores_strong_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_stores_weak_features" ADD CONSTRAINT "feature_stores_weak_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_stores" ADD CONSTRAINT "feature_stores_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_mbti_profiles_mbti_type_scores" ADD CONSTRAINT "store_mbti_profiles_mbti_type_scores_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."store_mbti_profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_mbti_profiles_axis_reasons" ADD CONSTRAINT "store_mbti_profiles_axis_reasons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."store_mbti_profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_mbti_profiles" ADD CONSTRAINT "store_mbti_profiles_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "review_likes" ADD CONSTRAINT "review_likes_reviews_id_reviews_id_fk" FOREIGN KEY ("reviews_id") REFERENCES "public"."reviews"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "review_likes" ADD CONSTRAINT "review_likes_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_likes" ADD CONSTRAINT "store_likes_stores_id_stores_id_fk" FOREIGN KEY ("stores_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_likes" ADD CONSTRAINT "store_likes_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "feature_users_feature_scores" ADD CONSTRAINT "feature_users_feature_scores_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_users_strong_preferences" ADD CONSTRAINT "feature_users_strong_preferences_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_users_weak_preferences" ADD CONSTRAINT "feature_users_weak_preferences_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_users" ADD CONSTRAINT "feature_users_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "feature_survey_questions_options_feature_mappings" ADD CONSTRAINT "feature_survey_questions_options_feature_mappings_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_survey_questions_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_survey_questions_options" ADD CONSTRAINT "feature_survey_questions_options_images_id_images_id_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "feature_survey_questions_options" ADD CONSTRAINT "feature_survey_questions_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_survey_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_survey_questions" ADD CONSTRAINT "feature_survey_questions_survey_id_feature_survey_definitions_id_fk" FOREIGN KEY ("survey_id") REFERENCES "public"."feature_survey_definitions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shown_qs" ADD CONSTRAINT "shown_qs_question_id_feature_survey_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."feature_survey_questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shown_qs" ADD CONSTRAINT "shown_qs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_survey_responses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "opt_keys" ADD CONSTRAINT "opt_keys_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."ans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "maps" ADD CONSTRAINT "maps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."ans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "ans" ADD CONSTRAINT "ans_question_id_feature_survey_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."feature_survey_questions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "ans" ADD CONSTRAINT "ans_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_survey_responses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "maps_total" ADD CONSTRAINT "maps_total_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_survey_responses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_survey_responses" ADD CONSTRAINT "feature_survey_responses_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "feature_survey_responses" ADD CONSTRAINT "feature_survey_responses_survey_id_feature_survey_definitions_id_fk" FOREIGN KEY ("survey_id") REFERENCES "public"."feature_survey_definitions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_view_events" ADD CONSTRAINT "store_view_events_profile_id_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_view_events" ADD CONSTRAINT "store_view_events_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_view_daily_stats" ADD CONSTRAINT "store_view_daily_stats_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_view_totals" ADD CONSTRAINT "store_view_totals_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_jobs_log" ADD CONSTRAINT "payload_jobs_log_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payload_jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_permissions_fk" FOREIGN KEY ("permissions_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_roles_fk" FOREIGN KEY ("roles_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tenants_fk" FOREIGN KEY ("tenants_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_access_grants_fk" FOREIGN KEY ("access_grants_id") REFERENCES "public"."access_grants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stores_fk" FOREIGN KEY ("stores_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reviews_fk" FOREIGN KEY ("reviews_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ranking_segments_fk" FOREIGN KEY ("ranking_segments_id") REFERENCES "public"."ranking_segments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_rankings_fk" FOREIGN KEY ("store_rankings_id") REFERENCES "public"."store_rankings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_popularity_analytics_fk" FOREIGN KEY ("popularity_analytics_id") REFERENCES "public"."popularity_analytics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_popular_times_fk" FOREIGN KEY ("popular_times_id") REFERENCES "public"."popular_times"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_profiles_fk" FOREIGN KEY ("profiles_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_staff_profiles_fk" FOREIGN KEY ("staff_profiles_id") REFERENCES "public"."staff_profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_menu_groups_fk" FOREIGN KEY ("menu_groups_id") REFERENCES "public"."menu_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_menus_fk" FOREIGN KEY ("menus_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_price_range_fk" FOREIGN KEY ("store_price_range_id") REFERENCES "public"."store_price_range"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_genres_fk" FOREIGN KEY ("genres_id") REFERENCES "public"."genres"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payments_fk" FOREIGN KEY ("payments_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_opening_hours_fk" FOREIGN KEY ("store_opening_hours_id") REFERENCES "public"."store_opening_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_special_hours_fk" FOREIGN KEY ("store_special_hours_id") REFERENCES "public"."store_special_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_seats_fk" FOREIGN KEY ("seats_id") REFERENCES "public"."seats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_location_categories_fk" FOREIGN KEY ("location_categories_id") REFERENCES "public"."location_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ratings_fk" FOREIGN KEY ("ratings_id") REFERENCES "public"."ratings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_feature_tags_fk" FOREIGN KEY ("feature_tags_id") REFERENCES "public"."feature_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_feature_stores_fk" FOREIGN KEY ("feature_stores_id") REFERENCES "public"."feature_stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_mbti_profiles_fk" FOREIGN KEY ("store_mbti_profiles_id") REFERENCES "public"."store_mbti_profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_review_likes_fk" FOREIGN KEY ("review_likes_id") REFERENCES "public"."review_likes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_likes_fk" FOREIGN KEY ("store_likes_id") REFERENCES "public"."store_likes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_feature_users_fk" FOREIGN KEY ("feature_users_id") REFERENCES "public"."feature_users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_feature_survey_definitions_fk" FOREIGN KEY ("feature_survey_definitions_id") REFERENCES "public"."feature_survey_definitions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_feature_survey_questions_fk" FOREIGN KEY ("feature_survey_questions_id") REFERENCES "public"."feature_survey_questions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_feature_survey_responses_fk" FOREIGN KEY ("feature_survey_responses_id") REFERENCES "public"."feature_survey_responses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_auth_tokens_fk" FOREIGN KEY ("auth_tokens_id") REFERENCES "public"."auth_tokens"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_view_events_fk" FOREIGN KEY ("store_view_events_id") REFERENCES "public"."store_view_events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_view_daily_stats_fk" FOREIGN KEY ("store_view_daily_stats_id") REFERENCES "public"."store_view_daily_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_view_totals_fk" FOREIGN KEY ("store_view_totals_id") REFERENCES "public"."store_view_totals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tags_fk" FOREIGN KEY ("tags_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "permissions_key_idx" ON "permissions" USING btree ("key");
  CREATE INDEX "permissions_resource_idx" ON "permissions" USING btree ("resource");
  CREATE INDEX "permissions_action_idx" ON "permissions" USING btree ("action");
  CREATE INDEX "permissions_scope_support_idx" ON "permissions" USING btree ("scope_support");
  CREATE INDEX "permissions_updated_at_idx" ON "permissions" USING btree ("updated_at");
  CREATE INDEX "permissions_created_at_idx" ON "permissions" USING btree ("created_at");
  CREATE INDEX "roles_key_idx" ON "roles" USING btree ("key");
  CREATE INDEX "roles_scope_type_idx" ON "roles" USING btree ("scope_type");
  CREATE INDEX "roles_authority_level_idx" ON "roles" USING btree ("authority_level");
  CREATE INDEX "roles_rank_idx" ON "roles" USING btree ("rank");
  CREATE INDEX "roles_status_idx" ON "roles" USING btree ("status");
  CREATE INDEX "roles_tenant_idx" ON "roles" USING btree ("tenant_id");
  CREATE INDEX "roles_updated_at_idx" ON "roles" USING btree ("updated_at");
  CREATE INDEX "roles_created_at_idx" ON "roles" USING btree ("created_at");
  CREATE INDEX "roles_rels_order_idx" ON "roles_rels" USING btree ("order");
  CREATE INDEX "roles_rels_parent_idx" ON "roles_rels" USING btree ("parent_id");
  CREATE INDEX "roles_rels_path_idx" ON "roles_rels" USING btree ("path");
  CREATE INDEX "roles_rels_permissions_id_idx" ON "roles_rels" USING btree ("permissions_id");
  CREATE UNIQUE INDEX "tenants_tenant_id_idx" ON "tenants" USING btree ("tenant_id");
  CREATE INDEX "tenants_updated_at_idx" ON "tenants" USING btree ("updated_at");
  CREATE INDEX "tenants_created_at_idx" ON "tenants" USING btree ("created_at");
  CREATE INDEX "access_grants_tenant_idx" ON "access_grants" USING btree ("tenant_id");
  CREATE INDEX "access_grants_user_idx" ON "access_grants" USING btree ("user_id");
  CREATE INDEX "access_grants_role_idx" ON "access_grants" USING btree ("role_id");
  CREATE INDEX "access_grants_status_idx" ON "access_grants" USING btree ("status");
  CREATE INDEX "access_grants_store_idx" ON "access_grants" USING btree ("store_id");
  CREATE INDEX "access_grants_updated_at_idx" ON "access_grants" USING btree ("updated_at");
  CREATE INDEX "access_grants_created_at_idx" ON "access_grants" USING btree ("created_at");
  CREATE INDEX "stores_rating_summaries_order_idx" ON "stores_rating_summaries" USING btree ("_order");
  CREATE INDEX "stores_rating_summaries_parent_id_idx" ON "stores_rating_summaries" USING btree ("_parent_id");
  CREATE INDEX "stores_tenant_id_idx" ON "stores" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "stores_slug_idx" ON "stores" USING btree ("slug");
  CREATE UNIQUE INDEX "stores_google_place_id_idx" ON "stores" USING btree ("google_place_id");
  CREATE UNIQUE INDEX "stores_tabelog_store_id_idx" ON "stores" USING btree ("tabelog_store_id");
  CREATE INDEX "stores_updated_at_idx" ON "stores" USING btree ("updated_at");
  CREATE INDEX "stores_created_at_idx" ON "stores" USING btree ("created_at");
  CREATE INDEX "stores_rels_order_idx" ON "stores_rels" USING btree ("order");
  CREATE INDEX "stores_rels_parent_idx" ON "stores_rels" USING btree ("parent_id");
  CREATE INDEX "stores_rels_path_idx" ON "stores_rels" USING btree ("path");
  CREATE INDEX "stores_rels_genres_id_idx" ON "stores_rels" USING btree ("genres_id");
  CREATE INDEX "stores_rels_images_id_idx" ON "stores_rels" USING btree ("images_id");
  CREATE INDEX "stores_rels_categories_id_idx" ON "stores_rels" USING btree ("categories_id");
  CREATE INDEX "stores_rels_location_categories_id_idx" ON "stores_rels" USING btree ("location_categories_id");
  CREATE INDEX "stores_rels_payments_id_idx" ON "stores_rels" USING btree ("payments_id");
  CREATE INDEX "stores_rels_tags_id_idx" ON "stores_rels" USING btree ("tags_id");
  CREATE INDEX "users_global_roles_order_idx" ON "users_global_roles" USING btree ("order");
  CREATE INDEX "users_global_roles_parent_idx" ON "users_global_roles" USING btree ("parent_id");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "users_google_sub_idx" ON "users" USING btree ("google_sub");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE UNIQUE INDEX "users_username_idx" ON "users" USING btree ("username");
  CREATE INDEX "reviews_stores_idx" ON "reviews" USING btree ("stores_id");
  CREATE INDEX "reviews_profiles_idx" ON "reviews" USING btree ("profiles_id");
  CREATE INDEX "reviews_updated_at_idx" ON "reviews" USING btree ("updated_at");
  CREATE INDEX "reviews_created_at_idx" ON "reviews" USING btree ("created_at");
  CREATE INDEX "reviews_rels_order_idx" ON "reviews_rels" USING btree ("order");
  CREATE INDEX "reviews_rels_parent_idx" ON "reviews_rels" USING btree ("parent_id");
  CREATE INDEX "reviews_rels_path_idx" ON "reviews_rels" USING btree ("path");
  CREATE INDEX "reviews_rels_images_id_idx" ON "reviews_rels" USING btree ("images_id");
  CREATE INDEX "ranking_segments_tenant_id_idx" ON "ranking_segments" USING btree ("tenant_id");
  CREATE INDEX "ranking_segments_type_idx" ON "ranking_segments" USING btree ("type");
  CREATE INDEX "ranking_segments_updated_at_idx" ON "ranking_segments" USING btree ("updated_at");
  CREATE INDEX "ranking_segments_created_at_idx" ON "ranking_segments" USING btree ("created_at");
  CREATE UNIQUE INDEX "tenant_id_name_idx" ON "ranking_segments" USING btree ("tenant_id","name");
  CREATE INDEX "store_rankings_tenant_id_idx" ON "store_rankings" USING btree ("tenant_id");
  CREATE INDEX "store_rankings_segment_idx" ON "store_rankings" USING btree ("segment_id");
  CREATE INDEX "store_rankings_store_idx" ON "store_rankings" USING btree ("store_id");
  CREATE INDEX "store_rankings_updated_at_idx" ON "store_rankings" USING btree ("updated_at");
  CREATE INDEX "store_rankings_created_at_idx" ON "store_rankings" USING btree ("created_at");
  CREATE UNIQUE INDEX "segment_store_idx" ON "store_rankings" USING btree ("segment_id","store_id");
  CREATE INDEX "segment_rank_idx" ON "store_rankings" USING btree ("segment_id","rank");
  CREATE INDEX "popularity_analytics_tenant_id_idx" ON "popularity_analytics" USING btree ("tenant_id");
  CREATE INDEX "popularity_analytics_store_idx" ON "popularity_analytics" USING btree ("store_id");
  CREATE INDEX "popularity_analytics_calculated_at_idx" ON "popularity_analytics" USING btree ("calculated_at");
  CREATE INDEX "popularity_analytics_is_published_idx" ON "popularity_analytics" USING btree ("is_published");
  CREATE INDEX "popularity_analytics_is_used_calc_idx" ON "popularity_analytics" USING btree ("is_used_calc");
  CREATE INDEX "popularity_analytics_updated_at_idx" ON "popularity_analytics" USING btree ("updated_at");
  CREATE INDEX "popularity_analytics_created_at_idx" ON "popularity_analytics" USING btree ("created_at");
  CREATE UNIQUE INDEX "store_calculated_at_idx" ON "popularity_analytics" USING btree ("store_id","calculated_at");
  CREATE INDEX "calculated_at_is_published_idx" ON "popularity_analytics" USING btree ("calculated_at","is_published");
  CREATE INDEX "store_is_published_idx" ON "popularity_analytics" USING btree ("store_id","is_published");
  CREATE INDEX "popular_times_store_idx" ON "popular_times" USING btree ("store_id");
  CREATE INDEX "popular_times_updated_at_idx" ON "popular_times" USING btree ("updated_at");
  CREATE INDEX "popular_times_created_at_idx" ON "popular_times" USING btree ("created_at");
  CREATE INDEX "images_tenant_id_idx" ON "images" USING btree ("tenant_id");
  CREATE INDEX "images_updated_at_idx" ON "images" USING btree ("updated_at");
  CREATE INDEX "images_created_at_idx" ON "images" USING btree ("created_at");
  CREATE UNIQUE INDEX "images_filename_idx" ON "images" USING btree ("filename");
  CREATE INDEX "images_sizes_thumbnail_sizes_thumbnail_filename_idx" ON "images" USING btree ("sizes_thumbnail_filename");
  CREATE INDEX "images_sizes_small_sizes_small_filename_idx" ON "images" USING btree ("sizes_small_filename");
  CREATE INDEX "images_sizes_large_sizes_large_filename_idx" ON "images" USING btree ("sizes_large_filename");
  CREATE INDEX "images_sizes_xlarge_sizes_xlarge_filename_idx" ON "images" USING btree ("sizes_xlarge_filename");
  CREATE INDEX "images_rels_order_idx" ON "images_rels" USING btree ("order");
  CREATE INDEX "images_rels_parent_idx" ON "images_rels" USING btree ("parent_id");
  CREATE INDEX "images_rels_path_idx" ON "images_rels" USING btree ("path");
  CREATE INDEX "images_rels_stores_id_idx" ON "images_rels" USING btree ("stores_id");
  CREATE INDEX "images_rels_reviews_id_idx" ON "images_rels" USING btree ("reviews_id");
  CREATE INDEX "images_rels_profiles_id_idx" ON "images_rels" USING btree ("profiles_id");
  CREATE INDEX "images_rels_menus_id_idx" ON "images_rels" USING btree ("menus_id");
  CREATE INDEX "images_rels_seats_id_idx" ON "images_rels" USING btree ("seats_id");
  CREATE UNIQUE INDEX "profiles_user_idx" ON "profiles" USING btree ("user_id");
  CREATE INDEX "profiles_thumbnail_idx" ON "profiles" USING btree ("thumbnail_id");
  CREATE UNIQUE INDEX "profiles_nickname_idx" ON "profiles" USING btree ("nickname");
  CREATE INDEX "profiles_updated_at_idx" ON "profiles" USING btree ("updated_at");
  CREATE INDEX "profiles_created_at_idx" ON "profiles" USING btree ("created_at");
  CREATE INDEX "staff_profiles_approved_by_idx" ON "staff_profiles" USING btree ("approved_by_id");
  CREATE UNIQUE INDEX "staff_profiles_user_idx" ON "staff_profiles" USING btree ("user_id");
  CREATE INDEX "staff_profiles_tenant_idx" ON "staff_profiles" USING btree ("tenant_id");
  CREATE INDEX "staff_profiles_primary_store_idx" ON "staff_profiles" USING btree ("primary_store_id");
  CREATE INDEX "staff_profiles_thumbnail_idx" ON "staff_profiles" USING btree ("thumbnail_id");
  CREATE INDEX "staff_profiles_updated_at_idx" ON "staff_profiles" USING btree ("updated_at");
  CREATE INDEX "staff_profiles_created_at_idx" ON "staff_profiles" USING btree ("created_at");
  CREATE INDEX "menu_groups_store_idx" ON "menu_groups" USING btree ("store_id");
  CREATE INDEX "menu_groups_updated_at_idx" ON "menu_groups" USING btree ("updated_at");
  CREATE INDEX "menu_groups_created_at_idx" ON "menu_groups" USING btree ("created_at");
  CREATE INDEX "menus_store_idx" ON "menus" USING btree ("store_id");
  CREATE INDEX "menus_group_idx" ON "menus" USING btree ("group_id");
  CREATE INDEX "menus_updated_at_idx" ON "menus" USING btree ("updated_at");
  CREATE INDEX "menus_created_at_idx" ON "menus" USING btree ("created_at");
  CREATE INDEX "menus_rels_order_idx" ON "menus_rels" USING btree ("order");
  CREATE INDEX "menus_rels_parent_idx" ON "menus_rels" USING btree ("parent_id");
  CREATE INDEX "menus_rels_path_idx" ON "menus_rels" USING btree ("path");
  CREATE INDEX "menus_rels_images_id_idx" ON "menus_rels" USING btree ("images_id");
  CREATE INDEX "menus_rels_categories_id_idx" ON "menus_rels" USING btree ("categories_id");
  CREATE INDEX "store_price_range_store_idx" ON "store_price_range" USING btree ("store_id");
  CREATE INDEX "store_price_range_updated_at_idx" ON "store_price_range" USING btree ("updated_at");
  CREATE INDEX "store_price_range_created_at_idx" ON "store_price_range" USING btree ("created_at");
  CREATE UNIQUE INDEX "genres_slug_idx" ON "genres" USING btree ("slug");
  CREATE INDEX "genres_categories_idx" ON "genres" USING btree ("categories_id");
  CREATE INDEX "genres_updated_at_idx" ON "genres" USING btree ("updated_at");
  CREATE INDEX "genres_created_at_idx" ON "genres" USING btree ("created_at");
  CREATE INDEX "payments_value_idx" ON "payments" USING btree ("value");
  CREATE INDEX "payments_updated_at_idx" ON "payments" USING btree ("updated_at");
  CREATE INDEX "payments_created_at_idx" ON "payments" USING btree ("created_at");
  CREATE INDEX "store_opening_hours_store_idx" ON "store_opening_hours" USING btree ("store_id");
  CREATE INDEX "store_opening_hours_updated_at_idx" ON "store_opening_hours" USING btree ("updated_at");
  CREATE INDEX "store_opening_hours_created_at_idx" ON "store_opening_hours" USING btree ("created_at");
  CREATE INDEX "store_special_hours_store_idx" ON "store_special_hours" USING btree ("store_id");
  CREATE INDEX "store_special_hours_updated_at_idx" ON "store_special_hours" USING btree ("updated_at");
  CREATE INDEX "store_special_hours_created_at_idx" ON "store_special_hours" USING btree ("created_at");
  CREATE INDEX "seats_store_idx" ON "seats" USING btree ("store_id");
  CREATE INDEX "seats_updated_at_idx" ON "seats" USING btree ("updated_at");
  CREATE INDEX "seats_created_at_idx" ON "seats" USING btree ("created_at");
  CREATE INDEX "seats_rels_order_idx" ON "seats_rels" USING btree ("order");
  CREATE INDEX "seats_rels_parent_idx" ON "seats_rels" USING btree ("parent_id");
  CREATE INDEX "seats_rels_path_idx" ON "seats_rels" USING btree ("path");
  CREATE INDEX "seats_rels_images_id_idx" ON "seats_rels" USING btree ("images_id");
  CREATE INDEX "seats_rels_categories_id_idx" ON "seats_rels" USING btree ("categories_id");
  CREATE UNIQUE INDEX "categories_slug_idx" ON "categories" USING btree ("slug");
  CREATE UNIQUE INDEX "categories_full_path_idx" ON "categories" USING btree ("full_path");
  CREATE INDEX "categories_parent_idx" ON "categories" USING btree ("parent_id");
  CREATE INDEX "categories_updated_at_idx" ON "categories" USING btree ("updated_at");
  CREATE INDEX "categories_created_at_idx" ON "categories" USING btree ("created_at");
  CREATE UNIQUE INDEX "location_categories_slug_idx" ON "location_categories" USING btree ("slug");
  CREATE UNIQUE INDEX "location_categories_full_path_idx" ON "location_categories" USING btree ("full_path");
  CREATE INDEX "location_categories_parent_idx" ON "location_categories" USING btree ("parent_id");
  CREATE INDEX "location_categories_updated_at_idx" ON "location_categories" USING btree ("updated_at");
  CREATE INDEX "location_categories_created_at_idx" ON "location_categories" USING btree ("created_at");
  CREATE INDEX "ratings_store_idx" ON "ratings" USING btree ("store_id");
  CREATE INDEX "ratings_updated_at_idx" ON "ratings" USING btree ("updated_at");
  CREATE INDEX "ratings_created_at_idx" ON "ratings" USING btree ("created_at");
  CREATE INDEX "feature_tags_updated_at_idx" ON "feature_tags" USING btree ("updated_at");
  CREATE INDEX "feature_tags_created_at_idx" ON "feature_tags" USING btree ("created_at");
  CREATE INDEX "feature_tags_rels_order_idx" ON "feature_tags_rels" USING btree ("order");
  CREATE INDEX "feature_tags_rels_parent_idx" ON "feature_tags_rels" USING btree ("parent_id");
  CREATE INDEX "feature_tags_rels_path_idx" ON "feature_tags_rels" USING btree ("path");
  CREATE INDEX "feature_tags_rels_stores_id_idx" ON "feature_tags_rels" USING btree ("stores_id");
  CREATE INDEX "feature_tags_rels_profiles_id_idx" ON "feature_tags_rels" USING btree ("profiles_id");
  CREATE INDEX "feature_stores_feature_scores_order_idx" ON "feature_stores_feature_scores" USING btree ("_order");
  CREATE INDEX "feature_stores_feature_scores_parent_id_idx" ON "feature_stores_feature_scores" USING btree ("_parent_id");
  CREATE INDEX "feature_stores_strong_features_order_idx" ON "feature_stores_strong_features" USING btree ("_order");
  CREATE INDEX "feature_stores_strong_features_parent_id_idx" ON "feature_stores_strong_features" USING btree ("_parent_id");
  CREATE INDEX "feature_stores_weak_features_order_idx" ON "feature_stores_weak_features" USING btree ("_order");
  CREATE INDEX "feature_stores_weak_features_parent_id_idx" ON "feature_stores_weak_features" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "feature_stores_store_idx" ON "feature_stores" USING btree ("store_id");
  CREATE INDEX "feature_stores_status_idx" ON "feature_stores" USING btree ("status");
  CREATE INDEX "feature_stores_updated_at_idx" ON "feature_stores" USING btree ("updated_at");
  CREATE INDEX "feature_stores_created_at_idx" ON "feature_stores" USING btree ("created_at");
  CREATE INDEX "store_mbti_profiles_mbti_type_scores_order_idx" ON "store_mbti_profiles_mbti_type_scores" USING btree ("_order");
  CREATE INDEX "store_mbti_profiles_mbti_type_scores_parent_id_idx" ON "store_mbti_profiles_mbti_type_scores" USING btree ("_parent_id");
  CREATE INDEX "store_mbti_profiles_axis_reasons_order_idx" ON "store_mbti_profiles_axis_reasons" USING btree ("_order");
  CREATE INDEX "store_mbti_profiles_axis_reasons_parent_id_idx" ON "store_mbti_profiles_axis_reasons" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "store_mbti_profiles_store_idx" ON "store_mbti_profiles" USING btree ("store_id");
  CREATE INDEX "store_mbti_profiles_status_idx" ON "store_mbti_profiles" USING btree ("status");
  CREATE INDEX "store_mbti_profiles_updated_at_idx" ON "store_mbti_profiles" USING btree ("updated_at");
  CREATE INDEX "store_mbti_profiles_created_at_idx" ON "store_mbti_profiles" USING btree ("created_at");
  CREATE INDEX "review_likes_reviews_idx" ON "review_likes" USING btree ("reviews_id");
  CREATE INDEX "review_likes_profile_idx" ON "review_likes" USING btree ("profile_id");
  CREATE INDEX "review_likes_updated_at_idx" ON "review_likes" USING btree ("updated_at");
  CREATE INDEX "review_likes_created_at_idx" ON "review_likes" USING btree ("created_at");
  CREATE UNIQUE INDEX "reviews_profile_idx" ON "review_likes" USING btree ("reviews_id","profile_id");
  CREATE INDEX "store_likes_stores_idx" ON "store_likes" USING btree ("stores_id");
  CREATE INDEX "store_likes_profile_idx" ON "store_likes" USING btree ("profile_id");
  CREATE INDEX "store_likes_updated_at_idx" ON "store_likes" USING btree ("updated_at");
  CREATE INDEX "store_likes_created_at_idx" ON "store_likes" USING btree ("created_at");
  CREATE UNIQUE INDEX "stores_profile_idx" ON "store_likes" USING btree ("stores_id","profile_id");
  CREATE INDEX "feature_users_feature_scores_order_idx" ON "feature_users_feature_scores" USING btree ("_order");
  CREATE INDEX "feature_users_feature_scores_parent_id_idx" ON "feature_users_feature_scores" USING btree ("_parent_id");
  CREATE INDEX "feature_users_strong_preferences_order_idx" ON "feature_users_strong_preferences" USING btree ("_order");
  CREATE INDEX "feature_users_strong_preferences_parent_id_idx" ON "feature_users_strong_preferences" USING btree ("_parent_id");
  CREATE INDEX "feature_users_weak_preferences_order_idx" ON "feature_users_weak_preferences" USING btree ("_order");
  CREATE INDEX "feature_users_weak_preferences_parent_id_idx" ON "feature_users_weak_preferences" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "feature_users_profile_idx" ON "feature_users" USING btree ("profile_id");
  CREATE INDEX "feature_users_updated_at_idx" ON "feature_users" USING btree ("updated_at");
  CREATE INDEX "feature_users_created_at_idx" ON "feature_users" USING btree ("created_at");
  CREATE UNIQUE INDEX "feature_survey_definitions_survey_key_idx" ON "feature_survey_definitions" USING btree ("survey_key");
  CREATE INDEX "feature_survey_definitions_type_idx" ON "feature_survey_definitions" USING btree ("type");
  CREATE INDEX "feature_survey_definitions_version_idx" ON "feature_survey_definitions" USING btree ("version");
  CREATE INDEX "feature_survey_definitions_status_idx" ON "feature_survey_definitions" USING btree ("status");
  CREATE INDEX "feature_survey_definitions_current_active_idx" ON "feature_survey_definitions" USING btree ("current_active");
  CREATE INDEX "feature_survey_definitions_updated_at_idx" ON "feature_survey_definitions" USING btree ("updated_at");
  CREATE INDEX "feature_survey_definitions_created_at_idx" ON "feature_survey_definitions" USING btree ("created_at");
  CREATE UNIQUE INDEX "type_version_idx" ON "feature_survey_definitions" USING btree ("type","version");
  CREATE INDEX "type_status_current_active_idx" ON "feature_survey_definitions" USING btree ("type","status","current_active");
  CREATE INDEX "feature_survey_questions_options_feature_mappings_order_idx" ON "feature_survey_questions_options_feature_mappings" USING btree ("_order");
  CREATE INDEX "feature_survey_questions_options_feature_mappings_parent_id_idx" ON "feature_survey_questions_options_feature_mappings" USING btree ("_parent_id");
  CREATE INDEX "feature_survey_questions_options_order_idx" ON "feature_survey_questions_options" USING btree ("_order");
  CREATE INDEX "feature_survey_questions_options_parent_id_idx" ON "feature_survey_questions_options" USING btree ("_parent_id");
  CREATE INDEX "feature_survey_questions_options_images_idx" ON "feature_survey_questions_options" USING btree ("images_id");
  CREATE INDEX "feature_survey_questions_survey_idx" ON "feature_survey_questions" USING btree ("survey_id");
  CREATE INDEX "feature_survey_questions_key_idx" ON "feature_survey_questions" USING btree ("key");
  CREATE UNIQUE INDEX "feature_survey_questions_survey_question_key_idx" ON "feature_survey_questions" USING btree ("survey_question_key");
  CREATE INDEX "feature_survey_questions_is_active_idx" ON "feature_survey_questions" USING btree ("is_active");
  CREATE INDEX "feature_survey_questions_updated_at_idx" ON "feature_survey_questions" USING btree ("updated_at");
  CREATE INDEX "feature_survey_questions_created_at_idx" ON "feature_survey_questions" USING btree ("created_at");
  CREATE UNIQUE INDEX "survey_key_idx" ON "feature_survey_questions" USING btree ("survey_id","key");
  CREATE INDEX "survey_is_active_priority_order_idx" ON "feature_survey_questions" USING btree ("survey_id","is_active","priority","order");
  CREATE INDEX "shown_qs_order_idx" ON "shown_qs" USING btree ("_order");
  CREATE INDEX "shown_qs_parent_id_idx" ON "shown_qs" USING btree ("_parent_id");
  CREATE INDEX "shown_qs_question_idx" ON "shown_qs" USING btree ("question_id");
  CREATE INDEX "opt_keys_order_idx" ON "opt_keys" USING btree ("_order");
  CREATE INDEX "opt_keys_parent_id_idx" ON "opt_keys" USING btree ("_parent_id");
  CREATE INDEX "maps_order_idx" ON "maps" USING btree ("_order");
  CREATE INDEX "maps_parent_id_idx" ON "maps" USING btree ("_parent_id");
  CREATE INDEX "ans_order_idx" ON "ans" USING btree ("_order");
  CREATE INDEX "ans_parent_id_idx" ON "ans" USING btree ("_parent_id");
  CREATE INDEX "ans_question_idx" ON "ans" USING btree ("question_id");
  CREATE INDEX "maps_total_order_idx" ON "maps_total" USING btree ("_order");
  CREATE INDEX "maps_total_parent_id_idx" ON "maps_total" USING btree ("_parent_id");
  CREATE INDEX "feature_survey_responses_profile_idx" ON "feature_survey_responses" USING btree ("profile_id");
  CREATE INDEX "feature_survey_responses_survey_idx" ON "feature_survey_responses" USING btree ("survey_id");
  CREATE INDEX "feature_survey_responses_survey_type_idx" ON "feature_survey_responses" USING btree ("survey_type");
  CREATE INDEX "feature_survey_responses_survey_version_idx" ON "feature_survey_responses" USING btree ("survey_version");
  CREATE INDEX "feature_survey_responses_survey_key_idx" ON "feature_survey_responses" USING btree ("survey_key");
  CREATE INDEX "feature_survey_responses_status_idx" ON "feature_survey_responses" USING btree ("status");
  CREATE INDEX "feature_survey_responses_feature_user_sync_status_idx" ON "feature_survey_responses" USING btree ("feature_user_sync_status");
  CREATE INDEX "feature_survey_responses_updated_at_idx" ON "feature_survey_responses" USING btree ("updated_at");
  CREATE INDEX "feature_survey_responses_created_at_idx" ON "feature_survey_responses" USING btree ("created_at");
  CREATE INDEX "profile_survey_status_idx" ON "feature_survey_responses" USING btree ("profile_id","survey_id","status");
  CREATE INDEX "profile_survey_type_survey_version_idx" ON "feature_survey_responses" USING btree ("profile_id","survey_type","survey_version");
  CREATE INDEX "feature_user_sync_status_updatedAt_idx" ON "feature_survey_responses" USING btree ("feature_user_sync_status","updated_at");
  CREATE INDEX "auth_tokens_type_idx" ON "auth_tokens" USING btree ("type");
  CREATE INDEX "auth_tokens_purpose_idx" ON "auth_tokens" USING btree ("purpose");
  CREATE INDEX "auth_tokens_email_idx" ON "auth_tokens" USING btree ("email");
  CREATE INDEX "auth_tokens_user_idx" ON "auth_tokens" USING btree ("user_id");
  CREATE UNIQUE INDEX "auth_tokens_token_idx" ON "auth_tokens" USING btree ("token");
  CREATE INDEX "auth_tokens_expires_at_idx" ON "auth_tokens" USING btree ("expires_at");
  CREATE INDEX "auth_tokens_used_at_idx" ON "auth_tokens" USING btree ("used_at");
  CREATE INDEX "auth_tokens_updated_at_idx" ON "auth_tokens" USING btree ("updated_at");
  CREATE INDEX "auth_tokens_created_at_idx" ON "auth_tokens" USING btree ("created_at");
  CREATE UNIQUE INDEX "store_view_events_visit_id_idx" ON "store_view_events" USING btree ("visit_id");
  CREATE INDEX "store_view_events_profile_idx" ON "store_view_events" USING btree ("profile_id");
  CREATE INDEX "store_view_events_session_id_idx" ON "store_view_events" USING btree ("session_id");
  CREATE INDEX "store_view_events_store_idx" ON "store_view_events" USING btree ("store_id");
  CREATE INDEX "store_view_events_visit_started_at_idx" ON "store_view_events" USING btree ("visit_started_at");
  CREATE INDEX "store_view_events_last_active_at_idx" ON "store_view_events" USING btree ("last_active_at");
  CREATE INDEX "store_view_events_updated_at_idx" ON "store_view_events" USING btree ("updated_at");
  CREATE INDEX "store_view_events_created_at_idx" ON "store_view_events" USING btree ("created_at");
  CREATE UNIQUE INDEX "visit_id_idx" ON "store_view_events" USING btree ("visit_id");
  CREATE INDEX "session_id_store_visit_started_at_idx" ON "store_view_events" USING btree ("session_id","store_id","visit_started_at");
  CREATE INDEX "profile_store_visit_started_at_idx" ON "store_view_events" USING btree ("profile_id","store_id","visit_started_at");
  CREATE INDEX "store_last_active_at_idx" ON "store_view_events" USING btree ("store_id","last_active_at");
  CREATE INDEX "profile_is_used_calc_last_active_at_idx" ON "store_view_events" USING btree ("profile_id","is_used_calc","last_active_at");
  CREATE INDEX "store_view_daily_stats_store_idx" ON "store_view_daily_stats" USING btree ("store_id");
  CREATE INDEX "store_view_daily_stats_stat_date_idx" ON "store_view_daily_stats" USING btree ("stat_date");
  CREATE INDEX "store_view_daily_stats_last_viewed_at_idx" ON "store_view_daily_stats" USING btree ("last_viewed_at");
  CREATE INDEX "store_view_daily_stats_updated_at_idx" ON "store_view_daily_stats" USING btree ("updated_at");
  CREATE INDEX "store_view_daily_stats_created_at_idx" ON "store_view_daily_stats" USING btree ("created_at");
  CREATE UNIQUE INDEX "store_stat_date_idx" ON "store_view_daily_stats" USING btree ("store_id","stat_date");
  CREATE INDEX "store_updatedAt_idx" ON "store_view_daily_stats" USING btree ("store_id","updated_at");
  CREATE INDEX "stat_date_view_count_idx" ON "store_view_daily_stats" USING btree ("stat_date","view_count");
  CREATE INDEX "stat_date_unique_view_count_idx" ON "store_view_daily_stats" USING btree ("stat_date","unique_view_count");
  CREATE INDEX "stat_date_engagement_count_idx" ON "store_view_daily_stats" USING btree ("stat_date","engagement_count");
  CREATE UNIQUE INDEX "store_view_totals_store_idx" ON "store_view_totals" USING btree ("store_id");
  CREATE INDEX "store_view_totals_last_aggregated_date_idx" ON "store_view_totals" USING btree ("last_aggregated_date");
  CREATE INDEX "store_view_totals_last_viewed_at_idx" ON "store_view_totals" USING btree ("last_viewed_at");
  CREATE INDEX "store_view_totals_popularity_score_idx" ON "store_view_totals" USING btree ("popularity_score");
  CREATE INDEX "store_view_totals_updated_at_idx" ON "store_view_totals" USING btree ("updated_at");
  CREATE INDEX "store_view_totals_created_at_idx" ON "store_view_totals" USING btree ("created_at");
  CREATE UNIQUE INDEX "store_idx" ON "store_view_totals" USING btree ("store_id");
  CREATE INDEX "total_view_count_idx" ON "store_view_totals" USING btree ("total_view_count");
  CREATE INDEX "updatedAt_idx" ON "store_view_totals" USING btree ("updated_at");
  CREATE INDEX "recent_7d_view_count_idx" ON "store_view_totals" USING btree ("recent_7d_view_count");
  CREATE INDEX "recent_7d_unique_view_count_idx" ON "store_view_totals" USING btree ("recent_7d_unique_view_count");
  CREATE INDEX "popularity_score_idx" ON "store_view_totals" USING btree ("popularity_score");
  CREATE UNIQUE INDEX "tags_slug_idx" ON "tags" USING btree ("slug");
  CREATE INDEX "tags_updated_at_idx" ON "tags" USING btree ("updated_at");
  CREATE INDEX "tags_created_at_idx" ON "tags" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_jobs_log_order_idx" ON "payload_jobs_log" USING btree ("_order");
  CREATE INDEX "payload_jobs_log_parent_id_idx" ON "payload_jobs_log" USING btree ("_parent_id");
  CREATE INDEX "payload_jobs_completed_at_idx" ON "payload_jobs" USING btree ("completed_at");
  CREATE INDEX "payload_jobs_total_tried_idx" ON "payload_jobs" USING btree ("total_tried");
  CREATE INDEX "payload_jobs_has_error_idx" ON "payload_jobs" USING btree ("has_error");
  CREATE INDEX "payload_jobs_task_slug_idx" ON "payload_jobs" USING btree ("task_slug");
  CREATE INDEX "payload_jobs_queue_idx" ON "payload_jobs" USING btree ("queue");
  CREATE INDEX "payload_jobs_wait_until_idx" ON "payload_jobs" USING btree ("wait_until");
  CREATE INDEX "payload_jobs_processing_idx" ON "payload_jobs" USING btree ("processing");
  CREATE INDEX "payload_jobs_updated_at_idx" ON "payload_jobs" USING btree ("updated_at");
  CREATE INDEX "payload_jobs_created_at_idx" ON "payload_jobs" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_permissions_id_idx" ON "payload_locked_documents_rels" USING btree ("permissions_id");
  CREATE INDEX "payload_locked_documents_rels_roles_id_idx" ON "payload_locked_documents_rels" USING btree ("roles_id");
  CREATE INDEX "payload_locked_documents_rels_tenants_id_idx" ON "payload_locked_documents_rels" USING btree ("tenants_id");
  CREATE INDEX "payload_locked_documents_rels_access_grants_id_idx" ON "payload_locked_documents_rels" USING btree ("access_grants_id");
  CREATE INDEX "payload_locked_documents_rels_stores_id_idx" ON "payload_locked_documents_rels" USING btree ("stores_id");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_reviews_id_idx" ON "payload_locked_documents_rels" USING btree ("reviews_id");
  CREATE INDEX "payload_locked_documents_rels_ranking_segments_id_idx" ON "payload_locked_documents_rels" USING btree ("ranking_segments_id");
  CREATE INDEX "payload_locked_documents_rels_store_rankings_id_idx" ON "payload_locked_documents_rels" USING btree ("store_rankings_id");
  CREATE INDEX "payload_locked_documents_rels_popularity_analytics_id_idx" ON "payload_locked_documents_rels" USING btree ("popularity_analytics_id");
  CREATE INDEX "payload_locked_documents_rels_popular_times_id_idx" ON "payload_locked_documents_rels" USING btree ("popular_times_id");
  CREATE INDEX "payload_locked_documents_rels_images_id_idx" ON "payload_locked_documents_rels" USING btree ("images_id");
  CREATE INDEX "payload_locked_documents_rels_profiles_id_idx" ON "payload_locked_documents_rels" USING btree ("profiles_id");
  CREATE INDEX "payload_locked_documents_rels_staff_profiles_id_idx" ON "payload_locked_documents_rels" USING btree ("staff_profiles_id");
  CREATE INDEX "payload_locked_documents_rels_menu_groups_id_idx" ON "payload_locked_documents_rels" USING btree ("menu_groups_id");
  CREATE INDEX "payload_locked_documents_rels_menus_id_idx" ON "payload_locked_documents_rels" USING btree ("menus_id");
  CREATE INDEX "payload_locked_documents_rels_store_price_range_id_idx" ON "payload_locked_documents_rels" USING btree ("store_price_range_id");
  CREATE INDEX "payload_locked_documents_rels_genres_id_idx" ON "payload_locked_documents_rels" USING btree ("genres_id");
  CREATE INDEX "payload_locked_documents_rels_payments_id_idx" ON "payload_locked_documents_rels" USING btree ("payments_id");
  CREATE INDEX "payload_locked_documents_rels_store_opening_hours_id_idx" ON "payload_locked_documents_rels" USING btree ("store_opening_hours_id");
  CREATE INDEX "payload_locked_documents_rels_store_special_hours_id_idx" ON "payload_locked_documents_rels" USING btree ("store_special_hours_id");
  CREATE INDEX "payload_locked_documents_rels_seats_id_idx" ON "payload_locked_documents_rels" USING btree ("seats_id");
  CREATE INDEX "payload_locked_documents_rels_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_location_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("location_categories_id");
  CREATE INDEX "payload_locked_documents_rels_ratings_id_idx" ON "payload_locked_documents_rels" USING btree ("ratings_id");
  CREATE INDEX "payload_locked_documents_rels_feature_tags_id_idx" ON "payload_locked_documents_rels" USING btree ("feature_tags_id");
  CREATE INDEX "payload_locked_documents_rels_feature_stores_id_idx" ON "payload_locked_documents_rels" USING btree ("feature_stores_id");
  CREATE INDEX "payload_locked_documents_rels_store_mbti_profiles_id_idx" ON "payload_locked_documents_rels" USING btree ("store_mbti_profiles_id");
  CREATE INDEX "payload_locked_documents_rels_review_likes_id_idx" ON "payload_locked_documents_rels" USING btree ("review_likes_id");
  CREATE INDEX "payload_locked_documents_rels_store_likes_id_idx" ON "payload_locked_documents_rels" USING btree ("store_likes_id");
  CREATE INDEX "payload_locked_documents_rels_feature_users_id_idx" ON "payload_locked_documents_rels" USING btree ("feature_users_id");
  CREATE INDEX "payload_locked_documents_rels_feature_survey_definitions_idx" ON "payload_locked_documents_rels" USING btree ("feature_survey_definitions_id");
  CREATE INDEX "payload_locked_documents_rels_feature_survey_questions_i_idx" ON "payload_locked_documents_rels" USING btree ("feature_survey_questions_id");
  CREATE INDEX "payload_locked_documents_rels_feature_survey_responses_i_idx" ON "payload_locked_documents_rels" USING btree ("feature_survey_responses_id");
  CREATE INDEX "payload_locked_documents_rels_auth_tokens_id_idx" ON "payload_locked_documents_rels" USING btree ("auth_tokens_id");
  CREATE INDEX "payload_locked_documents_rels_store_view_events_id_idx" ON "payload_locked_documents_rels" USING btree ("store_view_events_id");
  CREATE INDEX "payload_locked_documents_rels_store_view_daily_stats_id_idx" ON "payload_locked_documents_rels" USING btree ("store_view_daily_stats_id");
  CREATE INDEX "payload_locked_documents_rels_store_view_totals_id_idx" ON "payload_locked_documents_rels" USING btree ("store_view_totals_id");
  CREATE INDEX "payload_locked_documents_rels_tags_id_idx" ON "payload_locked_documents_rels" USING btree ("tags_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "permissions" CASCADE;
  DROP TABLE "roles" CASCADE;
  DROP TABLE "roles_rels" CASCADE;
  DROP TABLE "tenants" CASCADE;
  DROP TABLE "access_grants" CASCADE;
  DROP TABLE "stores_rating_summaries" CASCADE;
  DROP TABLE "stores" CASCADE;
  DROP TABLE "stores_rels" CASCADE;
  DROP TABLE "users_global_roles" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "reviews" CASCADE;
  DROP TABLE "reviews_rels" CASCADE;
  DROP TABLE "ranking_segments" CASCADE;
  DROP TABLE "store_rankings" CASCADE;
  DROP TABLE "popularity_analytics" CASCADE;
  DROP TABLE "popular_times" CASCADE;
  DROP TABLE "images" CASCADE;
  DROP TABLE "images_rels" CASCADE;
  DROP TABLE "profiles" CASCADE;
  DROP TABLE "staff_profiles" CASCADE;
  DROP TABLE "menu_groups" CASCADE;
  DROP TABLE "menus" CASCADE;
  DROP TABLE "menus_rels" CASCADE;
  DROP TABLE "store_price_range" CASCADE;
  DROP TABLE "genres" CASCADE;
  DROP TABLE "payments" CASCADE;
  DROP TABLE "store_opening_hours" CASCADE;
  DROP TABLE "store_special_hours" CASCADE;
  DROP TABLE "seats" CASCADE;
  DROP TABLE "seats_rels" CASCADE;
  DROP TABLE "categories" CASCADE;
  DROP TABLE "location_categories" CASCADE;
  DROP TABLE "ratings" CASCADE;
  DROP TABLE "feature_tags" CASCADE;
  DROP TABLE "feature_tags_rels" CASCADE;
  DROP TABLE "feature_stores_feature_scores" CASCADE;
  DROP TABLE "feature_stores_strong_features" CASCADE;
  DROP TABLE "feature_stores_weak_features" CASCADE;
  DROP TABLE "feature_stores" CASCADE;
  DROP TABLE "store_mbti_profiles_mbti_type_scores" CASCADE;
  DROP TABLE "store_mbti_profiles_axis_reasons" CASCADE;
  DROP TABLE "store_mbti_profiles" CASCADE;
  DROP TABLE "review_likes" CASCADE;
  DROP TABLE "store_likes" CASCADE;
  DROP TABLE "feature_users_feature_scores" CASCADE;
  DROP TABLE "feature_users_strong_preferences" CASCADE;
  DROP TABLE "feature_users_weak_preferences" CASCADE;
  DROP TABLE "feature_users" CASCADE;
  DROP TABLE "feature_survey_definitions" CASCADE;
  DROP TABLE "feature_survey_questions_options_feature_mappings" CASCADE;
  DROP TABLE "feature_survey_questions_options" CASCADE;
  DROP TABLE "feature_survey_questions" CASCADE;
  DROP TABLE "shown_qs" CASCADE;
  DROP TABLE "opt_keys" CASCADE;
  DROP TABLE "maps" CASCADE;
  DROP TABLE "ans" CASCADE;
  DROP TABLE "maps_total" CASCADE;
  DROP TABLE "feature_survey_responses" CASCADE;
  DROP TABLE "auth_tokens" CASCADE;
  DROP TABLE "store_view_events" CASCADE;
  DROP TABLE "store_view_daily_stats" CASCADE;
  DROP TABLE "store_view_totals" CASCADE;
  DROP TABLE "tags" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_jobs_log" CASCADE;
  DROP TABLE "payload_jobs" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TABLE "payload_jobs_stats" CASCADE;
  DROP TYPE "public"."enum_permissions_resource";
  DROP TYPE "public"."enum_permissions_action";
  DROP TYPE "public"."enum_permissions_scope_support";
  DROP TYPE "public"."enum_roles_scope_type";
  DROP TYPE "public"."enum_roles_authority_level";
  DROP TYPE "public"."enum_roles_status";
  DROP TYPE "public"."enum_access_grants_status";
  DROP TYPE "public"."enum_stores_rating_summaries_service_type";
  DROP TYPE "public"."enum_users_global_roles";
  DROP TYPE "public"."enum_users_auth_provider";
  DROP TYPE "public"."enum_users_account_type";
  DROP TYPE "public"."enum_users_account_status";
  DROP TYPE "public"."enum_users_membership_level";
  DROP TYPE "public"."enum_reviews_status";
  DROP TYPE "public"."enum_reviews_reason";
  DROP TYPE "public"."enum_ranking_segments_type";
  DROP TYPE "public"."enum_images_type";
  DROP TYPE "public"."enum_images_source_type";
  DROP TYPE "public"."enum_images_status";
  DROP TYPE "public"."enum_profiles_occupation";
  DROP TYPE "public"."enum_profiles_gender";
  DROP TYPE "public"."enum_profiles_country";
  DROP TYPE "public"."enum_profiles_language_preference";
  DROP TYPE "public"."enum_profiles_mbti_type";
  DROP TYPE "public"."enum_profiles_mbti_variant";
  DROP TYPE "public"."enum_profiles_mbti_source";
  DROP TYPE "public"."enum_profiles_relationship_status";
  DROP TYPE "public"."enum_profiles_visibility";
  DROP TYPE "public"."enum_staff_profiles_approval";
  DROP TYPE "public"."enum_staff_profiles_employment_status";
  DROP TYPE "public"."enum_menus_type";
  DROP TYPE "public"."enum_store_opening_hours_day_of_week";
  DROP TYPE "public"."enum_seats_type";
  DROP TYPE "public"."enum_location_categories_kind";
  DROP TYPE "public"."enum_ratings_type";
  DROP TYPE "public"."enum_feature_tags_type";
  DROP TYPE "public"."enum_feature_tags_source";
  DROP TYPE "public"."enum_feature_stores_feature_scores_type";
  DROP TYPE "public"."enum_feature_stores_status";
  DROP TYPE "public"."enum_feature_stores_source";
  DROP TYPE "public"."enum_store_mbti_profiles_mbti_type_scores_type";
  DROP TYPE "public"."enum_store_mbti_profiles_axis_reasons_axis";
  DROP TYPE "public"."enum_store_mbti_profiles_status";
  DROP TYPE "public"."enum_store_mbti_profiles_source";
  DROP TYPE "public"."enum_feature_users_feature_scores_type";
  DROP TYPE "public"."enum_feature_users_status";
  DROP TYPE "public"."enum_feature_survey_definitions_type";
  DROP TYPE "public"."enum_feature_survey_definitions_status";
  DROP TYPE "public"."enum_feature_survey_definitions_question_selection_mode";
  DROP TYPE "public"."enum_feature_survey_definitions_reexposure_policy";
  DROP TYPE "public"."enum_feature_survey_questions_options_feature_mappings_type";
  DROP TYPE "public"."enum_feature_survey_questions_options_visual_type";
  DROP TYPE "public"."enum_feature_survey_questions_options_accent_theme";
  DROP TYPE "public"."enum_feature_survey_questions_question_type";
  DROP TYPE "public"."enum_feature_survey_questions_layout_type";
  DROP TYPE "public"."enum_maps_type";
  DROP TYPE "public"."enum_maps_total_type";
  DROP TYPE "public"."enum_feature_survey_responses_status";
  DROP TYPE "public"."enum_feature_survey_responses_source";
  DROP TYPE "public"."enum_feature_survey_responses_locale";
  DROP TYPE "public"."enum_feature_survey_responses_feature_user_sync_status";
  DROP TYPE "public"."enum_auth_tokens_type";
  DROP TYPE "public"."enum_store_view_events_last_visibility_state";
  DROP TYPE "public"."enum_store_view_daily_stats_unique_key_strategy";
  DROP TYPE "public"."enum_store_view_daily_stats_stat_bucket_basis";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_state";
  DROP TYPE "public"."enum_payload_jobs_task_slug";`)
}
