import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_departments_page_content_stats_icon" AS ENUM('code', 'layers', 'network', 'chart', 'brain', 'flask', 'book', 'briefcase', 'users', 'trophy', 'spark', 'shield', 'cloud', 'phone', 'search', 'rocket', 'globe', 'cap', 'gear', 'database');
  CREATE TYPE "public"."enum__departments_v_version_page_content_stats_icon" AS ENUM('code', 'layers', 'network', 'chart', 'brain', 'flask', 'book', 'briefcase', 'users', 'trophy', 'spark', 'shield', 'cloud', 'phone', 'search', 'rocket', 'globe', 'cap', 'gear', 'database');
  CREATE TYPE "public"."enum_programmes_page_content_stats_icon" AS ENUM('code', 'layers', 'network', 'chart', 'brain', 'flask', 'book', 'briefcase', 'users', 'trophy', 'spark', 'shield', 'cloud', 'phone', 'search', 'rocket', 'globe', 'cap', 'gear', 'database');
  CREATE TYPE "public"."enum__programmes_v_version_page_content_stats_icon" AS ENUM('code', 'layers', 'network', 'chart', 'brain', 'flask', 'book', 'briefcase', 'users', 'trophy', 'spark', 'shield', 'cloud', 'phone', 'search', 'rocket', 'globe', 'cap', 'gear', 'database');
  CREATE TABLE "departments_page_content_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_departments_page_content_stats_icon"
  );
  
  CREATE TABLE "departments_page_content_stats_locales" (
  	"value" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "department_head_quals" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "department_head_quals_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_departments_v_version_page_content_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__departments_v_version_page_content_stats_icon",
  	"_uuid" varchar
  );
  
  CREATE TABLE "_departments_v_version_page_content_stats_locales" (
  	"value" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_department_head_quals_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_department_head_quals_v_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "programmes_page_content_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_programmes_page_content_stats_icon"
  );
  
  CREATE TABLE "programmes_page_content_stats_locales" (
  	"value" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_programmes_v_version_page_content_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__programmes_v_version_page_content_stats_icon",
  	"_uuid" varchar
  );
  
  CREATE TABLE "_programmes_v_version_page_content_stats_locales" (
  	"value" varchar,
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "departments" ADD COLUMN "page_content_head_card_photo_id" integer;
  ALTER TABLE "departments_locales" ADD COLUMN "page_content_head_card_name" varchar;
  ALTER TABLE "departments_locales" ADD COLUMN "page_content_head_card_role_label" varchar;
  ALTER TABLE "departments_locales" ADD COLUMN "page_content_head_card_title" varchar;
  ALTER TABLE "_departments_v" ADD COLUMN "version_page_content_head_card_photo_id" integer;
  ALTER TABLE "_departments_v_locales" ADD COLUMN "version_page_content_head_card_name" varchar;
  ALTER TABLE "_departments_v_locales" ADD COLUMN "version_page_content_head_card_role_label" varchar;
  ALTER TABLE "_departments_v_locales" ADD COLUMN "version_page_content_head_card_title" varchar;
  ALTER TABLE "departments_page_content_stats" ADD CONSTRAINT "departments_page_content_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "departments_page_content_stats_locales" ADD CONSTRAINT "departments_page_content_stats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments_page_content_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "department_head_quals" ADD CONSTRAINT "department_head_quals_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "department_head_quals_locales" ADD CONSTRAINT "department_head_quals_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."department_head_quals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_version_page_content_stats" ADD CONSTRAINT "_departments_v_version_page_content_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_version_page_content_stats_locales" ADD CONSTRAINT "_departments_v_version_page_content_stats_locales_parent__fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v_version_page_content_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_department_head_quals_v" ADD CONSTRAINT "_department_head_quals_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_department_head_quals_v_locales" ADD CONSTRAINT "_department_head_quals_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_department_head_quals_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programmes_page_content_stats" ADD CONSTRAINT "programmes_page_content_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programmes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programmes_page_content_stats_locales" ADD CONSTRAINT "programmes_page_content_stats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programmes_page_content_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programmes_v_version_page_content_stats" ADD CONSTRAINT "_programmes_v_version_page_content_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programmes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programmes_v_version_page_content_stats_locales" ADD CONSTRAINT "_programmes_v_version_page_content_stats_locales_parent_i_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programmes_v_version_page_content_stats"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "departments_page_content_stats_order_idx" ON "departments_page_content_stats" USING btree ("_order");
  CREATE INDEX "departments_page_content_stats_parent_id_idx" ON "departments_page_content_stats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "departments_page_content_stats_locales_locale_parent_id_uniq" ON "departments_page_content_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "departments_page_content_stats_locales_parent_id_idx" ON "departments_page_content_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "department_head_quals_order_idx" ON "department_head_quals" USING btree ("_order");
  CREATE INDEX "department_head_quals_parent_id_idx" ON "department_head_quals" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "department_head_quals_locales_locale_parent_id_unique" ON "department_head_quals_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "department_head_quals_locales_parent_id_idx" ON "department_head_quals_locales" USING btree ("_parent_id");
  CREATE INDEX "_departments_v_version_page_content_stats_order_idx" ON "_departments_v_version_page_content_stats" USING btree ("_order");
  CREATE INDEX "_departments_v_version_page_content_stats_parent_id_idx" ON "_departments_v_version_page_content_stats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_departments_v_version_page_content_stats_locales_locale_par" ON "_departments_v_version_page_content_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_departments_v_version_page_content_stats_locales_parent_idx" ON "_departments_v_version_page_content_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "_department_head_quals_v_order_idx" ON "_department_head_quals_v" USING btree ("_order");
  CREATE INDEX "_department_head_quals_v_parent_id_idx" ON "_department_head_quals_v" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_department_head_quals_v_locales_locale_parent_id_unique" ON "_department_head_quals_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_department_head_quals_v_locales_parent_id_idx" ON "_department_head_quals_v_locales" USING btree ("_parent_id");
  CREATE INDEX "programmes_page_content_stats_order_idx" ON "programmes_page_content_stats" USING btree ("_order");
  CREATE INDEX "programmes_page_content_stats_parent_id_idx" ON "programmes_page_content_stats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "programmes_page_content_stats_locales_locale_parent_id_uniqu" ON "programmes_page_content_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "programmes_page_content_stats_locales_parent_id_idx" ON "programmes_page_content_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "_programmes_v_version_page_content_stats_order_idx" ON "_programmes_v_version_page_content_stats" USING btree ("_order");
  CREATE INDEX "_programmes_v_version_page_content_stats_parent_id_idx" ON "_programmes_v_version_page_content_stats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_programmes_v_version_page_content_stats_locales_locale_pare" ON "_programmes_v_version_page_content_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_programmes_v_version_page_content_stats_locales_parent__idx" ON "_programmes_v_version_page_content_stats_locales" USING btree ("_parent_id");
  ALTER TABLE "departments" ADD CONSTRAINT "departments_page_content_head_card_photo_id_media_id_fk" FOREIGN KEY ("page_content_head_card_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_departments_v" ADD CONSTRAINT "_departments_v_version_page_content_head_card_photo_id_media_id_fk" FOREIGN KEY ("version_page_content_head_card_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "departments_page_content_head_card_page_content_head_car_idx" ON "departments" USING btree ("page_content_head_card_photo_id");
  CREATE INDEX "_departments_v_version_page_content_head_card_version_pa_idx" ON "_departments_v" USING btree ("version_page_content_head_card_photo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "departments_page_content_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "departments_page_content_stats_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "department_head_quals" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "department_head_quals_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_departments_v_version_page_content_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_departments_v_version_page_content_stats_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_department_head_quals_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_department_head_quals_v_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "programmes_page_content_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "programmes_page_content_stats_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_programmes_v_version_page_content_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_programmes_v_version_page_content_stats_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "departments_page_content_stats" CASCADE;
  DROP TABLE "departments_page_content_stats_locales" CASCADE;
  DROP TABLE "department_head_quals" CASCADE;
  DROP TABLE "department_head_quals_locales" CASCADE;
  DROP TABLE "_departments_v_version_page_content_stats" CASCADE;
  DROP TABLE "_departments_v_version_page_content_stats_locales" CASCADE;
  DROP TABLE "_department_head_quals_v" CASCADE;
  DROP TABLE "_department_head_quals_v_locales" CASCADE;
  DROP TABLE "programmes_page_content_stats" CASCADE;
  DROP TABLE "programmes_page_content_stats_locales" CASCADE;
  DROP TABLE "_programmes_v_version_page_content_stats" CASCADE;
  DROP TABLE "_programmes_v_version_page_content_stats_locales" CASCADE;
  ALTER TABLE "departments" DROP CONSTRAINT "departments_page_content_head_card_photo_id_media_id_fk";
  
  ALTER TABLE "_departments_v" DROP CONSTRAINT "_departments_v_version_page_content_head_card_photo_id_media_id_fk";
  
  DROP INDEX "departments_page_content_head_card_page_content_head_car_idx";
  DROP INDEX "_departments_v_version_page_content_head_card_version_pa_idx";
  ALTER TABLE "departments" DROP COLUMN "page_content_head_card_photo_id";
  ALTER TABLE "departments_locales" DROP COLUMN "page_content_head_card_name";
  ALTER TABLE "departments_locales" DROP COLUMN "page_content_head_card_role_label";
  ALTER TABLE "departments_locales" DROP COLUMN "page_content_head_card_title";
  ALTER TABLE "_departments_v" DROP COLUMN "version_page_content_head_card_photo_id";
  ALTER TABLE "_departments_v_locales" DROP COLUMN "version_page_content_head_card_name";
  ALTER TABLE "_departments_v_locales" DROP COLUMN "version_page_content_head_card_role_label";
  ALTER TABLE "_departments_v_locales" DROP COLUMN "version_page_content_head_card_title";
  DROP TYPE "public"."enum_departments_page_content_stats_icon";
  DROP TYPE "public"."enum__departments_v_version_page_content_stats_icon";
  DROP TYPE "public"."enum_programmes_page_content_stats_icon";
  DROP TYPE "public"."enum__programmes_v_version_page_content_stats_icon";`)
}
