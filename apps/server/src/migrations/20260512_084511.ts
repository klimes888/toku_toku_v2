import { sql } from '@payloadcms/db-postgres'
import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_permissions_resource" AS ENUM('access_grants', 'stores', 'menus', 'menu-groups', 'reviews', 'images', 'feature_tags', 'popular-times', 'store_opening_hours', 'store_special_hours', 'store_price_range', 'ratings', 'payments', 'seats');
  CREATE TYPE "public"."enum_permissions_action" AS ENUM('read', 'create', 'update', 'delete', 'admin_ui_access');
  CREATE TYPE "public"."enum_permissions_scope_support" AS ENUM('tenant', 'store', 'both');
  CREATE TYPE "public"."enum_roles_scope_type" AS ENUM('tenant', 'store');
  CREATE TYPE "public"."enum_roles_authority_level" AS ENUM('owner', 'admin', 'manager', 'viewer');
  CREATE TYPE "public"."enum_roles_status" AS ENUM('active', 'disabled');
  CREATE TYPE "public"."enum_access_grants_status" AS ENUM('active', 'invited', 'disabled');
  CREATE TYPE "public"."enum_users_global_roles" AS ENUM('system_owner', 'system_admin', 'system_operator');
  CREATE TYPE "public"."enum_users_account_type" AS ENUM('system', 'staff', 'consumer');
  CREATE TYPE "public"."enum_users_account_status" AS ENUM('active', 'restricted', 'suspended', 'banned');
  CREATE TYPE "public"."enum_users_membership_level" AS ENUM('member', 'verified', 'premium');
  CREATE TYPE "public"."enum_ranking_segments_type" AS ENUM('gender', 'taste', 'global', 'custom');
  CREATE TYPE "public"."enum_images_type" AS ENUM('thumbnail', 'gallery', 'review', 'menu', 'profile', 'seats');
  CREATE TYPE "public"."enum_images_source_type" AS ENUM('crawler', 'user', 'admin');
  CREATE TYPE "public"."enum_profiles_occupation" AS ENUM('office', 'student', 'search');
  CREATE TYPE "public"."enum_profiles_gender" AS ENUM('male', 'female', 'other');
  CREATE TYPE "public"."enum_profiles_country" AS ENUM('kr', 'jp', 'ch', 'etc');
  CREATE TYPE "public"."enum_profiles_language_preference" AS ENUM('ko', 'ja', 'en');
  CREATE TYPE "public"."enum_profiles_relationship_status" AS ENUM('single', 'in_relationship', 'married', 'unknown');
  CREATE TYPE "public"."enum_profiles_visibility" AS ENUM('public', 'private');
  CREATE TYPE "public"."enum_menus_type" AS ENUM('food', 'party', 'drink');
  CREATE TYPE "public"."enum_store_opening_hours_day_of_week" AS ENUM('0', '1', '2', '3', '4', '5', '6', '7', '8', '9');
  CREATE TYPE "public"."enum_seats_type" AS ENUM('table', 'counter', 'room', 'booking', 'private_room', 'digging_kotatsu', 'stand_bar', 'semi_private_room', 'terrace', 'Separation');
  CREATE TYPE "public"."enum_ratings_type" AS ENUM('total', 'food', 'sevice', 'mood', 'drink', 'cost_performance');
  CREATE TYPE "public"."enum_feature_tags_type" AS ENUM('drink', 'purpose', 'store_type', 'mood', 'age_group', 'budget', 'nationality', 'gender_group', 'companions', 'food');
  CREATE TYPE "public"."enum_feature_tags_source" AS ENUM('admin', 'ai', 'user', 'system');
  CREATE TYPE "public"."enum_feature_stores_feature_scores_type" AS ENUM('drink', 'purpose', 'store_type', 'mood', 'age_group', 'budget', 'nationality', 'gender_group', 'companions', 'food');
  CREATE TYPE "public"."enum_feature_stores_status" AS ENUM('draft', 'analyzing', 'analyzed', 'approved', 'rejected', 'failed');
  CREATE TYPE "public"."enum_feature_stores_source" AS ENUM('ai', 'admin', 'system');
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
  	"address" jsonb DEFAULT '{"en":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""},"ja":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""},"ko":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""}}'::jsonb NOT NULL,
  	"lat" varchar NOT NULL,
  	"lng" varchar NOT NULL,
  	"price_avg" varchar,
  	"avg_price" numeric,
  	"google_place_id" varchar,
  	"tabelog_store_id" varchar,
  	"telephone" varchar,
  	"opened_date" timestamp(3) with time zone,
  	"total_rating" numeric,
  	"sns" jsonb DEFAULT '{"instagram":""}'::jsonb,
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
  	"payments_id" integer,
  	"store_opening_hours_id" integer,
  	"store_special_hours_id" integer,
  	"store_price_range_id" integer,
  	"ratings_id" integer,
  	"menu_groups_id" integer,
  	"menus_id" integer,
  	"seats_id" integer,
  	"popular_times_id" integer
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
  	"account_type" "enum_users_account_type" DEFAULT 'consumer' NOT NULL,
  	"account_status" "enum_users_account_status" DEFAULT 'active' NOT NULL,
  	"membership_level" "enum_users_membership_level" DEFAULT 'member' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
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
  	"store_id" integer NOT NULL,
  	"author_name" varchar NOT NULL,
  	"rating" numeric NOT NULL,
  	"body" varchar NOT NULL,
  	"reviewed_at" timestamp(3) with time zone,
  	"thumbnail_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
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
  	"calculated_at" timestamp(3) with time zone,
  	"meta" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ranking_factors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"label" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"description" varchar,
  	"is_active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_ranking_factors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"ranking_id" integer NOT NULL,
  	"factor_id" integer NOT NULL,
  	"score" numeric NOT NULL,
  	"weight" numeric,
  	"raw_value" numeric,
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
  	"nickname" varchar,
  	"occupation" "enum_profiles_occupation",
  	"gender" "enum_profiles_gender",
  	"age" numeric,
  	"country" "enum_profiles_country" DEFAULT 'etc',
  	"language_preference" "enum_profiles_language_preference" DEFAULT 'ko',
  	"relationship_status" "enum_profiles_relationship_status" DEFAULT 'unknown',
  	"visibility" "enum_profiles_visibility" DEFAULT 'public',
  	"last_active_at" timestamp(3) with time zone,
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
  	"type" varchar NOT NULL,
  	"descript" varchar,
  	"value" varchar NOT NULL,
  	"store_id" integer NOT NULL,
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
  	"tenant_id" varchar NOT NULL,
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
  
  CREATE TABLE "ratings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"store_id" integer NOT NULL,
  	"type" "enum_ratings_type" NOT NULL,
  	"ratings" numeric DEFAULT 0 NOT NULL,
  	"section" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "feature_tags" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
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
  	"users_id" integer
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
  	"input_snapshot" jsonb,
  	"raw_ai_response" jsonb,
  	"error_message" varchar,
  	"analyzed_at" timestamp(3) with time zone,
  	"approved_at" timestamp(3) with time zone,
  	"review_stats" jsonb DEFAULT '{"total_review_count":0,"analyzed_review_count":0,"language_counts":{},"positive_ratio":0}'::jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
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
  	"ranking_factors_id" integer,
  	"store_ranking_factors_id" integer,
  	"popular_times_id" integer,
  	"images_id" integer,
  	"profiles_id" integer,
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
  	"feature_stores_id" integer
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
  
  ALTER TABLE "roles" ADD CONSTRAINT "roles_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "roles_rels" ADD CONSTRAINT "roles_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "roles_rels" ADD CONSTRAINT "roles_rels_permissions_fk" FOREIGN KEY ("permissions_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "access_grants" ADD CONSTRAINT "access_grants_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_genres_fk" FOREIGN KEY ("genres_id") REFERENCES "public"."genres"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_payments_fk" FOREIGN KEY ("payments_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_store_opening_hours_fk" FOREIGN KEY ("store_opening_hours_id") REFERENCES "public"."store_opening_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_store_special_hours_fk" FOREIGN KEY ("store_special_hours_id") REFERENCES "public"."store_special_hours"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_store_price_range_fk" FOREIGN KEY ("store_price_range_id") REFERENCES "public"."store_price_range"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_ratings_fk" FOREIGN KEY ("ratings_id") REFERENCES "public"."ratings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_menu_groups_fk" FOREIGN KEY ("menu_groups_id") REFERENCES "public"."menu_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_menus_fk" FOREIGN KEY ("menus_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_seats_fk" FOREIGN KEY ("seats_id") REFERENCES "public"."seats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_popular_times_fk" FOREIGN KEY ("popular_times_id") REFERENCES "public"."popular_times"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_global_roles" ADD CONSTRAINT "users_global_roles_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_thumbnail_id_images_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_rankings" ADD CONSTRAINT "store_rankings_segment_id_ranking_segments_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."ranking_segments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_rankings" ADD CONSTRAINT "store_rankings_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_ranking_factors" ADD CONSTRAINT "store_ranking_factors_ranking_id_store_rankings_id_fk" FOREIGN KEY ("ranking_id") REFERENCES "public"."store_rankings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_ranking_factors" ADD CONSTRAINT "store_ranking_factors_factor_id_ranking_factors_id_fk" FOREIGN KEY ("factor_id") REFERENCES "public"."ranking_factors"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "popular_times" ADD CONSTRAINT "popular_times_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_stores_fk" FOREIGN KEY ("stores_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_reviews_fk" FOREIGN KEY ("reviews_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_profiles_fk" FOREIGN KEY ("profiles_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_menus_fk" FOREIGN KEY ("menus_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_seats_fk" FOREIGN KEY ("seats_id") REFERENCES "public"."seats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "profiles" ADD CONSTRAINT "profiles_thumbnail_id_images_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menu_groups" ADD CONSTRAINT "menu_groups_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus" ADD CONSTRAINT "menus_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus" ADD CONSTRAINT "menus_group_id_menu_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."menu_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_rels" ADD CONSTRAINT "menus_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus_rels" ADD CONSTRAINT "menus_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus_rels" ADD CONSTRAINT "menus_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_price_range" ADD CONSTRAINT "store_price_range_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "genres" ADD CONSTRAINT "genres_categories_id_categories_id_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payments" ADD CONSTRAINT "payments_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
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
  ALTER TABLE "feature_tags_rels" ADD CONSTRAINT "feature_tags_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_stores_feature_scores" ADD CONSTRAINT "feature_stores_feature_scores_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_stores_strong_features" ADD CONSTRAINT "feature_stores_strong_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_stores_weak_features" ADD CONSTRAINT "feature_stores_weak_features_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."feature_stores"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "feature_stores" ADD CONSTRAINT "feature_stores_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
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
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ranking_factors_fk" FOREIGN KEY ("ranking_factors_id") REFERENCES "public"."ranking_factors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_ranking_factors_fk" FOREIGN KEY ("store_ranking_factors_id") REFERENCES "public"."store_ranking_factors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_popular_times_fk" FOREIGN KEY ("popular_times_id") REFERENCES "public"."popular_times"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_images_fk" FOREIGN KEY ("images_id") REFERENCES "public"."images"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_profiles_fk" FOREIGN KEY ("profiles_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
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
  CREATE INDEX "stores_rels_payments_id_idx" ON "stores_rels" USING btree ("payments_id");
  CREATE INDEX "stores_rels_store_opening_hours_id_idx" ON "stores_rels" USING btree ("store_opening_hours_id");
  CREATE INDEX "stores_rels_store_special_hours_id_idx" ON "stores_rels" USING btree ("store_special_hours_id");
  CREATE INDEX "stores_rels_store_price_range_id_idx" ON "stores_rels" USING btree ("store_price_range_id");
  CREATE INDEX "stores_rels_ratings_id_idx" ON "stores_rels" USING btree ("ratings_id");
  CREATE INDEX "stores_rels_menu_groups_id_idx" ON "stores_rels" USING btree ("menu_groups_id");
  CREATE INDEX "stores_rels_menus_id_idx" ON "stores_rels" USING btree ("menus_id");
  CREATE INDEX "stores_rels_seats_id_idx" ON "stores_rels" USING btree ("seats_id");
  CREATE INDEX "stores_rels_popular_times_id_idx" ON "stores_rels" USING btree ("popular_times_id");
  CREATE INDEX "users_global_roles_order_idx" ON "users_global_roles" USING btree ("order");
  CREATE INDEX "users_global_roles_parent_idx" ON "users_global_roles" USING btree ("parent_id");
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_username_idx" ON "users" USING btree ("username");
  CREATE INDEX "reviews_store_idx" ON "reviews" USING btree ("store_id");
  CREATE INDEX "reviews_thumbnail_idx" ON "reviews" USING btree ("thumbnail_id");
  CREATE INDEX "reviews_updated_at_idx" ON "reviews" USING btree ("updated_at");
  CREATE INDEX "reviews_created_at_idx" ON "reviews" USING btree ("created_at");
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
  CREATE INDEX "ranking_factors_tenant_id_idx" ON "ranking_factors" USING btree ("tenant_id");
  CREATE INDEX "ranking_factors_updated_at_idx" ON "ranking_factors" USING btree ("updated_at");
  CREATE INDEX "ranking_factors_created_at_idx" ON "ranking_factors" USING btree ("created_at");
  CREATE UNIQUE INDEX "tenant_id_name_1_idx" ON "ranking_factors" USING btree ("tenant_id","name");
  CREATE INDEX "store_ranking_factors_tenant_id_idx" ON "store_ranking_factors" USING btree ("tenant_id");
  CREATE INDEX "store_ranking_factors_ranking_idx" ON "store_ranking_factors" USING btree ("ranking_id");
  CREATE INDEX "store_ranking_factors_factor_idx" ON "store_ranking_factors" USING btree ("factor_id");
  CREATE INDEX "store_ranking_factors_updated_at_idx" ON "store_ranking_factors" USING btree ("updated_at");
  CREATE INDEX "store_ranking_factors_created_at_idx" ON "store_ranking_factors" USING btree ("created_at");
  CREATE UNIQUE INDEX "ranking_factor_idx" ON "store_ranking_factors" USING btree ("ranking_id","factor_id");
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
  CREATE INDEX "profiles_updated_at_idx" ON "profiles" USING btree ("updated_at");
  CREATE INDEX "profiles_created_at_idx" ON "profiles" USING btree ("created_at");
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
  CREATE INDEX "payments_store_idx" ON "payments" USING btree ("store_id");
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
  CREATE INDEX "location_categories_tenant_id_idx" ON "location_categories" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "location_categories_slug_idx" ON "location_categories" USING btree ("slug");
  CREATE UNIQUE INDEX "location_categories_full_path_idx" ON "location_categories" USING btree ("full_path");
  CREATE INDEX "location_categories_parent_idx" ON "location_categories" USING btree ("parent_id");
  CREATE INDEX "location_categories_updated_at_idx" ON "location_categories" USING btree ("updated_at");
  CREATE INDEX "location_categories_created_at_idx" ON "location_categories" USING btree ("created_at");
  CREATE INDEX "ratings_store_idx" ON "ratings" USING btree ("store_id");
  CREATE INDEX "ratings_updated_at_idx" ON "ratings" USING btree ("updated_at");
  CREATE INDEX "ratings_created_at_idx" ON "ratings" USING btree ("created_at");
  CREATE INDEX "feature_tags_tenant_id_idx" ON "feature_tags" USING btree ("tenant_id");
  CREATE INDEX "feature_tags_updated_at_idx" ON "feature_tags" USING btree ("updated_at");
  CREATE INDEX "feature_tags_created_at_idx" ON "feature_tags" USING btree ("created_at");
  CREATE INDEX "feature_tags_rels_order_idx" ON "feature_tags_rels" USING btree ("order");
  CREATE INDEX "feature_tags_rels_parent_idx" ON "feature_tags_rels" USING btree ("parent_id");
  CREATE INDEX "feature_tags_rels_path_idx" ON "feature_tags_rels" USING btree ("path");
  CREATE INDEX "feature_tags_rels_stores_id_idx" ON "feature_tags_rels" USING btree ("stores_id");
  CREATE INDEX "feature_tags_rels_users_id_idx" ON "feature_tags_rels" USING btree ("users_id");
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
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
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
  CREATE INDEX "payload_locked_documents_rels_ranking_factors_id_idx" ON "payload_locked_documents_rels" USING btree ("ranking_factors_id");
  CREATE INDEX "payload_locked_documents_rels_store_ranking_factors_id_idx" ON "payload_locked_documents_rels" USING btree ("store_ranking_factors_id");
  CREATE INDEX "payload_locked_documents_rels_popular_times_id_idx" ON "payload_locked_documents_rels" USING btree ("popular_times_id");
  CREATE INDEX "payload_locked_documents_rels_images_id_idx" ON "payload_locked_documents_rels" USING btree ("images_id");
  CREATE INDEX "payload_locked_documents_rels_profiles_id_idx" ON "payload_locked_documents_rels" USING btree ("profiles_id");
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
  DROP TABLE "stores" CASCADE;
  DROP TABLE "stores_rels" CASCADE;
  DROP TABLE "users_global_roles" CASCADE;
  DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "reviews" CASCADE;
  DROP TABLE "ranking_segments" CASCADE;
  DROP TABLE "store_rankings" CASCADE;
  DROP TABLE "ranking_factors" CASCADE;
  DROP TABLE "store_ranking_factors" CASCADE;
  DROP TABLE "popular_times" CASCADE;
  DROP TABLE "images" CASCADE;
  DROP TABLE "images_rels" CASCADE;
  DROP TABLE "profiles" CASCADE;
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
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TYPE "public"."enum_permissions_resource";
  DROP TYPE "public"."enum_permissions_action";
  DROP TYPE "public"."enum_permissions_scope_support";
  DROP TYPE "public"."enum_roles_scope_type";
  DROP TYPE "public"."enum_roles_authority_level";
  DROP TYPE "public"."enum_roles_status";
  DROP TYPE "public"."enum_access_grants_status";
  DROP TYPE "public"."enum_users_global_roles";
  DROP TYPE "public"."enum_users_account_type";
  DROP TYPE "public"."enum_users_account_status";
  DROP TYPE "public"."enum_users_membership_level";
  DROP TYPE "public"."enum_ranking_segments_type";
  DROP TYPE "public"."enum_images_type";
  DROP TYPE "public"."enum_images_source_type";
  DROP TYPE "public"."enum_profiles_occupation";
  DROP TYPE "public"."enum_profiles_gender";
  DROP TYPE "public"."enum_profiles_country";
  DROP TYPE "public"."enum_profiles_language_preference";
  DROP TYPE "public"."enum_profiles_relationship_status";
  DROP TYPE "public"."enum_profiles_visibility";
  DROP TYPE "public"."enum_menus_type";
  DROP TYPE "public"."enum_store_opening_hours_day_of_week";
  DROP TYPE "public"."enum_seats_type";
  DROP TYPE "public"."enum_ratings_type";
  DROP TYPE "public"."enum_feature_tags_type";
  DROP TYPE "public"."enum_feature_tags_source";
  DROP TYPE "public"."enum_feature_stores_feature_scores_type";
  DROP TYPE "public"."enum_feature_stores_status";
  DROP TYPE "public"."enum_feature_stores_source";`)
}
