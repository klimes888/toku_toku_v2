import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_ranking_segments_type" AS ENUM('gender', 'taste', 'global', 'custom');
  CREATE TYPE "public"."enum_menus_type" AS ENUM('menu', 'party');
  CREATE TYPE "public"."enum_seats_type" AS ENUM('table', 'counter', 'room', 'booking', 'private_room', 'digging_kotatsu', 'stand_bar', 'semi_private_room', 'terrace', 'Separation');
  ALTER TYPE "public"."enum_images_type" ADD VALUE 'seats';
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
  
  CREATE TABLE "menu_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" varchar NOT NULL,
  	"store_id" integer NOT NULL,
  	"slug" varchar NOT NULL,
  	"name" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb NOT NULL,
  	"description" jsonb DEFAULT '{"en":"","ja":"","ko":""}'::jsonb,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "menus_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"categories_id" integer
  );
  
  CREATE TABLE "seats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"type" "enum_seats_type" NOT NULL,
  	"thumbnail_id" integer,
  	"thumbnail_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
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
  
  ALTER TABLE "genres_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "genres_rels" CASCADE;
  DROP INDEX "profiles_tenant_id_idx";
  DROP INDEX "payments_tenant_id_idx";
  DROP INDEX "profiles_thumbnail_idx";
  ALTER TABLE "menus" ALTER COLUMN "title" SET DATA TYPE jsonb;
  ALTER TABLE "menus" ALTER COLUMN "title" SET DEFAULT '{"en":"","ja":"","ko":""}'::jsonb;
  ALTER TABLE "menus" ALTER COLUMN "description" SET DATA TYPE jsonb;
  ALTER TABLE "menus" ALTER COLUMN "description" SET DEFAULT '{"en":"","ja":"","ko":""}'::jsonb;
  ALTER TABLE "stores" ADD COLUMN "slug" varchar NOT NULL;
  ALTER TABLE "stores" ADD COLUMN "thumbnail_id" integer;
  ALTER TABLE "stores" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "stores_rels" ADD COLUMN "categories_id" integer;
  ALTER TABLE "reviews" ADD COLUMN "thumbnail_id" integer;
  ALTER TABLE "reviews" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "images_rels" ADD COLUMN "seats_id" integer;
  ALTER TABLE "profiles" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "menus" ADD COLUMN "group_id" integer;
  ALTER TABLE "menus" ADD COLUMN "type" "enum_menus_type" DEFAULT 'menu' NOT NULL;
  ALTER TABLE "menus" ADD COLUMN "price_amount" numeric;
  ALTER TABLE "menus" ADD COLUMN "price_text" varchar;
  ALTER TABLE "menus" ADD COLUMN "price_note" varchar;
  ALTER TABLE "menus" ADD COLUMN "is_signature" boolean DEFAULT false;
  ALTER TABLE "menus" ADD COLUMN "order" numeric DEFAULT 0;
  ALTER TABLE "menus" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "genres" ADD COLUMN "categories_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ranking_segments_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "store_rankings_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ranking_factors_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "store_ranking_factors_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "menu_groups_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "seats_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "categories_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "location_categories_id" integer;
  ALTER TABLE "store_rankings" ADD CONSTRAINT "store_rankings_segment_id_ranking_segments_id_fk" FOREIGN KEY ("segment_id") REFERENCES "public"."ranking_segments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_rankings" ADD CONSTRAINT "store_rankings_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_ranking_factors" ADD CONSTRAINT "store_ranking_factors_ranking_id_store_rankings_id_fk" FOREIGN KEY ("ranking_id") REFERENCES "public"."store_rankings"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_ranking_factors" ADD CONSTRAINT "store_ranking_factors_factor_id_ranking_factors_id_fk" FOREIGN KEY ("factor_id") REFERENCES "public"."ranking_factors"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menu_groups" ADD CONSTRAINT "menu_groups_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "menus_rels" ADD CONSTRAINT "menus_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus_rels" ADD CONSTRAINT "menus_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "seats" ADD CONSTRAINT "seats_thumbnail_id_images_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_id_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "location_categories" ADD CONSTRAINT "location_categories_parent_id_location_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."location_categories"("id") ON DELETE set null ON UPDATE no action;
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
  CREATE INDEX "menu_groups_tenant_id_idx" ON "menu_groups" USING btree ("tenant_id");
  CREATE INDEX "menu_groups_store_idx" ON "menu_groups" USING btree ("store_id");
  CREATE INDEX "menu_groups_updated_at_idx" ON "menu_groups" USING btree ("updated_at");
  CREATE INDEX "menu_groups_created_at_idx" ON "menu_groups" USING btree ("created_at");
  CREATE INDEX "menus_rels_order_idx" ON "menus_rels" USING btree ("order");
  CREATE INDEX "menus_rels_parent_idx" ON "menus_rels" USING btree ("parent_id");
  CREATE INDEX "menus_rels_path_idx" ON "menus_rels" USING btree ("path");
  CREATE INDEX "menus_rels_categories_id_idx" ON "menus_rels" USING btree ("categories_id");
  CREATE INDEX "seats_thumbnail_idx" ON "seats" USING btree ("thumbnail_id");
  CREATE INDEX "seats_updated_at_idx" ON "seats" USING btree ("updated_at");
  CREATE INDEX "seats_created_at_idx" ON "seats" USING btree ("created_at");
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
  ALTER TABLE "stores" ADD CONSTRAINT "stores_thumbnail_id_images_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_thumbnail_id_images_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "images_rels" ADD CONSTRAINT "images_rels_seats_fk" FOREIGN KEY ("seats_id") REFERENCES "public"."seats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "menus" ADD CONSTRAINT "menus_group_id_menu_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."menu_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "genres" ADD CONSTRAINT "genres_categories_id_categories_id_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ranking_segments_fk" FOREIGN KEY ("ranking_segments_id") REFERENCES "public"."ranking_segments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_rankings_fk" FOREIGN KEY ("store_rankings_id") REFERENCES "public"."store_rankings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ranking_factors_fk" FOREIGN KEY ("ranking_factors_id") REFERENCES "public"."ranking_factors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_ranking_factors_fk" FOREIGN KEY ("store_ranking_factors_id") REFERENCES "public"."store_ranking_factors"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_menu_groups_fk" FOREIGN KEY ("menu_groups_id") REFERENCES "public"."menu_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_seats_fk" FOREIGN KEY ("seats_id") REFERENCES "public"."seats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_location_categories_fk" FOREIGN KEY ("location_categories_id") REFERENCES "public"."location_categories"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "stores_slug_idx" ON "stores" USING btree ("slug");
  CREATE INDEX "stores_thumbnail_idx" ON "stores" USING btree ("thumbnail_id");
  CREATE INDEX "stores_rels_categories_id_idx" ON "stores_rels" USING btree ("categories_id");
  CREATE INDEX "reviews_thumbnail_idx" ON "reviews" USING btree ("thumbnail_id");
  CREATE INDEX "images_rels_seats_id_idx" ON "images_rels" USING btree ("seats_id");
  CREATE INDEX "menus_group_idx" ON "menus" USING btree ("group_id");
  CREATE INDEX "genres_categories_idx" ON "genres" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_ranking_segments_id_idx" ON "payload_locked_documents_rels" USING btree ("ranking_segments_id");
  CREATE INDEX "payload_locked_documents_rels_store_rankings_id_idx" ON "payload_locked_documents_rels" USING btree ("store_rankings_id");
  CREATE INDEX "payload_locked_documents_rels_ranking_factors_id_idx" ON "payload_locked_documents_rels" USING btree ("ranking_factors_id");
  CREATE INDEX "payload_locked_documents_rels_store_ranking_factors_id_idx" ON "payload_locked_documents_rels" USING btree ("store_ranking_factors_id");
  CREATE INDEX "payload_locked_documents_rels_menu_groups_id_idx" ON "payload_locked_documents_rels" USING btree ("menu_groups_id");
  CREATE INDEX "payload_locked_documents_rels_seats_id_idx" ON "payload_locked_documents_rels" USING btree ("seats_id");
  CREATE INDEX "payload_locked_documents_rels_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_location_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("location_categories_id");
  CREATE INDEX "profiles_thumbnail_idx" ON "profiles" USING btree ("thumbnail_id");
  ALTER TABLE "profiles" DROP COLUMN "tenant_id";
  ALTER TABLE "menus" DROP COLUMN "price";
  ALTER TABLE "payments" DROP COLUMN "tenant_id";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "genres_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"stores_id" integer
  );
  
  ALTER TABLE "ranking_segments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "store_rankings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ranking_factors" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "store_ranking_factors" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "menu_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "menus_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "seats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "location_categories" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "ranking_segments" CASCADE;
  DROP TABLE "store_rankings" CASCADE;
  DROP TABLE "ranking_factors" CASCADE;
  DROP TABLE "store_ranking_factors" CASCADE;
  DROP TABLE "menu_groups" CASCADE;
  DROP TABLE "menus_rels" CASCADE;
  DROP TABLE "seats" CASCADE;
  DROP TABLE "categories" CASCADE;
  DROP TABLE "location_categories" CASCADE;
  ALTER TABLE "stores" DROP CONSTRAINT "stores_thumbnail_id_images_id_fk";
  
  ALTER TABLE "stores_rels" DROP CONSTRAINT "stores_rels_categories_fk";
  
  ALTER TABLE "reviews" DROP CONSTRAINT "reviews_thumbnail_id_images_id_fk";
  
  ALTER TABLE "images_rels" DROP CONSTRAINT "images_rels_seats_fk";
  
  ALTER TABLE "menus" DROP CONSTRAINT "menus_group_id_menu_groups_id_fk";
  
  ALTER TABLE "genres" DROP CONSTRAINT "genres_categories_id_categories_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ranking_segments_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_store_rankings_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ranking_factors_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_store_ranking_factors_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_menu_groups_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_seats_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_categories_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_location_categories_fk";
  
  ALTER TABLE "images" ALTER COLUMN "type" SET DATA TYPE text;
  DROP TYPE "public"."enum_images_type";
  CREATE TYPE "public"."enum_images_type" AS ENUM('thumbnail', 'gallery', 'review', 'menu', 'profile');
  ALTER TABLE "images" ALTER COLUMN "type" SET DATA TYPE "public"."enum_images_type" USING "type"::"public"."enum_images_type";
  DROP INDEX "stores_slug_idx";
  DROP INDEX "stores_thumbnail_idx";
  DROP INDEX "stores_rels_categories_id_idx";
  DROP INDEX "reviews_thumbnail_idx";
  DROP INDEX "images_rels_seats_id_idx";
  DROP INDEX "menus_group_idx";
  DROP INDEX "genres_categories_idx";
  DROP INDEX "payload_locked_documents_rels_ranking_segments_id_idx";
  DROP INDEX "payload_locked_documents_rels_store_rankings_id_idx";
  DROP INDEX "payload_locked_documents_rels_ranking_factors_id_idx";
  DROP INDEX "payload_locked_documents_rels_store_ranking_factors_id_idx";
  DROP INDEX "payload_locked_documents_rels_menu_groups_id_idx";
  DROP INDEX "payload_locked_documents_rels_seats_id_idx";
  DROP INDEX "payload_locked_documents_rels_categories_id_idx";
  DROP INDEX "payload_locked_documents_rels_location_categories_id_idx";
  DROP INDEX "profiles_thumbnail_idx";
  ALTER TABLE "menus" ALTER COLUMN "title" SET DATA TYPE varchar;
  ALTER TABLE "menus" ALTER COLUMN "title" DROP DEFAULT;
  ALTER TABLE "menus" ALTER COLUMN "description" SET DATA TYPE varchar;
  ALTER TABLE "menus" ALTER COLUMN "description" DROP DEFAULT;
  ALTER TABLE "profiles" ADD COLUMN "tenant_id" varchar NOT NULL;
  ALTER TABLE "menus" ADD COLUMN "price" numeric NOT NULL;
  ALTER TABLE "payments" ADD COLUMN "tenant_id" varchar NOT NULL;
  ALTER TABLE "genres_rels" ADD CONSTRAINT "genres_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."genres"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "genres_rels" ADD CONSTRAINT "genres_rels_stores_fk" FOREIGN KEY ("stores_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "genres_rels_order_idx" ON "genres_rels" USING btree ("order");
  CREATE INDEX "genres_rels_parent_idx" ON "genres_rels" USING btree ("parent_id");
  CREATE INDEX "genres_rels_path_idx" ON "genres_rels" USING btree ("path");
  CREATE INDEX "genres_rels_stores_id_idx" ON "genres_rels" USING btree ("stores_id");
  CREATE INDEX "profiles_tenant_id_idx" ON "profiles" USING btree ("tenant_id");
  CREATE INDEX "payments_tenant_id_idx" ON "payments" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "profiles_thumbnail_idx" ON "profiles" USING btree ("thumbnail_id");
  ALTER TABLE "stores" DROP COLUMN "slug";
  ALTER TABLE "stores" DROP COLUMN "thumbnail_id";
  ALTER TABLE "stores" DROP COLUMN "thumbnail_url";
  ALTER TABLE "stores_rels" DROP COLUMN "categories_id";
  ALTER TABLE "reviews" DROP COLUMN "thumbnail_id";
  ALTER TABLE "reviews" DROP COLUMN "thumbnail_url";
  ALTER TABLE "images_rels" DROP COLUMN "seats_id";
  ALTER TABLE "profiles" DROP COLUMN "thumbnail_url";
  ALTER TABLE "menus" DROP COLUMN "group_id";
  ALTER TABLE "menus" DROP COLUMN "type";
  ALTER TABLE "menus" DROP COLUMN "price_amount";
  ALTER TABLE "menus" DROP COLUMN "price_text";
  ALTER TABLE "menus" DROP COLUMN "price_note";
  ALTER TABLE "menus" DROP COLUMN "is_signature";
  ALTER TABLE "menus" DROP COLUMN "order";
  ALTER TABLE "menus" DROP COLUMN "thumbnail_url";
  ALTER TABLE "genres" DROP COLUMN "categories_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ranking_segments_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "store_rankings_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ranking_factors_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "store_ranking_factors_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "menu_groups_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "seats_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "categories_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "location_categories_id";
  DROP TYPE "public"."enum_ranking_segments_type";
  DROP TYPE "public"."enum_menus_type";
  DROP TYPE "public"."enum_seats_type";`)
}
