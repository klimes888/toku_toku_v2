import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "stores" ALTER COLUMN "address" SET DEFAULT '{"en":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""},"ja":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""},"ko":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""}}'::jsonb;
  ALTER TABLE "images" ADD COLUMN "prefix" varchar DEFAULT '';
  ALTER TABLE "menu_groups" ADD COLUMN "present_title" varchar NOT NULL;
  ALTER TABLE "menus" ADD COLUMN "slug" varchar NOT NULL;
  ALTER TABLE "menus" ADD COLUMN "present_title" varchar NOT NULL;
  ALTER TABLE "seats" ADD COLUMN "present_title" varchar;
  ALTER TABLE "stores" DROP COLUMN "thumbnail_url";
  ALTER TABLE "reviews" DROP COLUMN "thumbnail_url";
  ALTER TABLE "profiles" DROP COLUMN "thumbnail_url";
  ALTER TABLE "menus" DROP COLUMN "thumbnail_url";
  ALTER TABLE "seats" DROP COLUMN "thumbnail_url";`)

  // Update seats present_title based on type label.en
  await db.execute(sql`
   UPDATE "seats"
   SET "present_title" = CASE "type"
     WHEN 'table' THEN 'Table'
     WHEN 'counter' THEN 'Counter'
     WHEN 'room' THEN 'Room'
     WHEN 'booking' THEN 'Book'
     WHEN 'private_room' THEN 'Private room'
     WHEN 'digging_kotatsu' THEN 'Digging kotatsu'
     WHEN 'stand_bar' THEN 'Stand bar'
     WHEN 'semi_private_room' THEN 'Semi private room'
     WHEN 'terrace' THEN 'Terrace'
     WHEN 'Separation' THEN 'Separation'
     ELSE 'Table'
   END`)

  await db.execute(sql`
   ALTER TABLE "seats" ALTER COLUMN "present_title" SET NOT NULL`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "stores" ALTER COLUMN "address" SET DEFAULT '{"en":"","ja":{"street_address":"","address_locality":"","address_region":"","postal_code":"","address_country":""},"ko":""}'::jsonb;
  ALTER TABLE "stores" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "reviews" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "profiles" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "menus" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "seats" ADD COLUMN "thumbnail_url" varchar;
  ALTER TABLE "images" DROP COLUMN "prefix";
  ALTER TABLE "menu_groups" DROP COLUMN "present_title";
  ALTER TABLE "menus" DROP COLUMN "slug";
  ALTER TABLE "menus" DROP COLUMN "present_title";
  ALTER TABLE "seats" DROP COLUMN "present_title";`)
}
