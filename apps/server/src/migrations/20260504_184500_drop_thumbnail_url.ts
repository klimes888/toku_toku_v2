import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "stores" DROP COLUMN IF EXISTS "thumbnail_url";
    ALTER TABLE "menus" DROP COLUMN IF EXISTS "thumbnail_url";
    ALTER TABLE "seats" DROP COLUMN IF EXISTS "thumbnail_url";
    ALTER TABLE "reviews" DROP COLUMN IF EXISTS "thumbnail_url";
    ALTER TABLE "profiles" DROP COLUMN IF EXISTS "thumbnail_url";
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "stores" ADD COLUMN "thumbnail_url" varchar;
    ALTER TABLE "menus" ADD COLUMN "thumbnail_url" varchar;
    ALTER TABLE "seats" ADD COLUMN "thumbnail_url" varchar;
    ALTER TABLE "reviews" ADD COLUMN "thumbnail_url" varchar;
    ALTER TABLE "profiles" ADD COLUMN "thumbnail_url" varchar;
  `)
}
