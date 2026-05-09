import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "menus" ALTER COLUMN "type" SET DATA TYPE text;
  ALTER TABLE "menus" ALTER COLUMN "type" SET DEFAULT 'food'::text;
  DROP TYPE "public"."enum_menus_type";
  CREATE TYPE "public"."enum_menus_type" AS ENUM('food', 'party', 'drink');
  ALTER TABLE "menus" ALTER COLUMN "type" SET DEFAULT 'food'::"public"."enum_menus_type";
  ALTER TABLE "menus" ALTER COLUMN "type" SET DATA TYPE "public"."enum_menus_type" USING "type"::"public"."enum_menus_type";
  ALTER TABLE "stores" ADD COLUMN "present_title" varchar DEFAULT '' NOT NULL;
  ALTER TABLE "stores_rels" ADD COLUMN "menus_id" integer;
  ALTER TABLE "stores_rels" ADD COLUMN "popular_times_id" integer;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_menus_fk" FOREIGN KEY ("menus_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stores_rels" ADD CONSTRAINT "stores_rels_popular_times_fk" FOREIGN KEY ("popular_times_id") REFERENCES "public"."popular_times"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "stores_rels_menus_id_idx" ON "stores_rels" USING btree ("menus_id");
  CREATE INDEX "stores_rels_popular_times_id_idx" ON "stores_rels" USING btree ("popular_times_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "stores_rels" DROP CONSTRAINT "stores_rels_menus_fk";
  
  ALTER TABLE "stores_rels" DROP CONSTRAINT "stores_rels_popular_times_fk";
  
  ALTER TABLE "menus" ALTER COLUMN "type" SET DATA TYPE text;
  ALTER TABLE "menus" ALTER COLUMN "type" SET DEFAULT 'menu'::text;
  DROP TYPE "public"."enum_menus_type";
  CREATE TYPE "public"."enum_menus_type" AS ENUM('menu', 'party');
  ALTER TABLE "menus" ALTER COLUMN "type" SET DEFAULT 'menu'::"public"."enum_menus_type";
  ALTER TABLE "menus" ALTER COLUMN "type" SET DATA TYPE "public"."enum_menus_type" USING "type"::"public"."enum_menus_type";
  DROP INDEX "stores_rels_menus_id_idx";
  DROP INDEX "stores_rels_popular_times_id_idx";
  ALTER TABLE "stores" DROP COLUMN "present_title";
  ALTER TABLE "stores_rels" DROP COLUMN "menus_id";
  ALTER TABLE "stores_rels" DROP COLUMN "popular_times_id";`)
}
