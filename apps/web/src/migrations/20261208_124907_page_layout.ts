import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_departments_blocks_built_in_band" AS ENUM('news', 'overview', 'why', 'programmes', 'postgraduate', 'labs', 'research', 'careers', 'student-life', 'people', 'alumni', 'faq', 'contact', 'sources');
  CREATE TYPE "public"."enum_departments_blocks_text_band_tone" AS ENUM('light', 'green');
  CREATE TYPE "public"."enum__departments_v_blocks_built_in_band" AS ENUM('news', 'overview', 'why', 'programmes', 'postgraduate', 'labs', 'research', 'careers', 'student-life', 'people', 'alumni', 'faq', 'contact', 'sources');
  CREATE TYPE "public"."enum__departments_v_blocks_text_band_tone" AS ENUM('light', 'green');
  CREATE TYPE "public"."enum_programmes_blocks_built_in_band" AS ENUM('news', 'overview', 'why', 'outcomes', 'curriculum', 'tracks', 'careers', 'alumni', 'admission', 'faq');
  CREATE TYPE "public"."enum_programmes_blocks_text_band_tone" AS ENUM('light', 'green');
  CREATE TYPE "public"."enum__programmes_v_blocks_built_in_band" AS ENUM('news', 'overview', 'why', 'outcomes', 'curriculum', 'tracks', 'careers', 'alumni', 'admission', 'faq');
  CREATE TYPE "public"."enum__programmes_v_blocks_text_band_tone" AS ENUM('light', 'green');
  CREATE TABLE "departments_blocks_built_in" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"band" "enum_departments_blocks_built_in_band",
  	"block_name" varchar
  );
  
  CREATE TABLE "departments_blocks_text_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"body" varchar,
  	"body_ur" varchar,
  	"button_label" varchar,
  	"button_label_ur" varchar,
  	"button_href" varchar,
  	"tone" "enum_departments_blocks_text_band_tone" DEFAULT 'light',
  	"block_name" varchar
  );
  
  CREATE TABLE "departments_blocks_picture_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"picture_id" integer,
  	"caption" varchar,
  	"caption_ur" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "departments_blocks_cards_band_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"title_ur" varchar,
  	"text" varchar,
  	"text_ur" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "departments_blocks_cards_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_departments_v_blocks_built_in" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"band" "enum__departments_v_blocks_built_in_band",
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_departments_v_blocks_text_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"body" varchar,
  	"body_ur" varchar,
  	"button_label" varchar,
  	"button_label_ur" varchar,
  	"button_href" varchar,
  	"tone" "enum__departments_v_blocks_text_band_tone" DEFAULT 'light',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_departments_v_blocks_picture_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"picture_id" integer,
  	"caption" varchar,
  	"caption_ur" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_departments_v_blocks_cards_band_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"title_ur" varchar,
  	"text" varchar,
  	"text_ur" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_departments_v_blocks_cards_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "programmes_blocks_built_in" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"band" "enum_programmes_blocks_built_in_band",
  	"block_name" varchar
  );
  
  CREATE TABLE "programmes_blocks_text_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"body" varchar,
  	"body_ur" varchar,
  	"button_label" varchar,
  	"button_label_ur" varchar,
  	"button_href" varchar,
  	"tone" "enum_programmes_blocks_text_band_tone" DEFAULT 'light',
  	"block_name" varchar
  );
  
  CREATE TABLE "programmes_blocks_picture_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"picture_id" integer,
  	"caption" varchar,
  	"caption_ur" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "programmes_blocks_cards_band_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"title_ur" varchar,
  	"text" varchar,
  	"text_ur" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "programmes_blocks_cards_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_programmes_v_blocks_built_in" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"band" "enum__programmes_v_blocks_built_in_band",
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_programmes_v_blocks_text_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"body" varchar,
  	"body_ur" varchar,
  	"button_label" varchar,
  	"button_label_ur" varchar,
  	"button_href" varchar,
  	"tone" "enum__programmes_v_blocks_text_band_tone" DEFAULT 'light',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_programmes_v_blocks_picture_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"picture_id" integer,
  	"caption" varchar,
  	"caption_ur" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_programmes_v_blocks_cards_band_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"title_ur" varchar,
  	"text" varchar,
  	"text_ur" varchar,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_programmes_v_blocks_cards_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  ALTER TABLE "departments_blocks_built_in" ADD CONSTRAINT "departments_blocks_built_in_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "departments_blocks_text_band" ADD CONSTRAINT "departments_blocks_text_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "departments_blocks_picture_band" ADD CONSTRAINT "departments_blocks_picture_band_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "departments_blocks_picture_band" ADD CONSTRAINT "departments_blocks_picture_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "departments_blocks_cards_band_cards" ADD CONSTRAINT "departments_blocks_cards_band_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments_blocks_cards_band"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "departments_blocks_cards_band" ADD CONSTRAINT "departments_blocks_cards_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_blocks_built_in" ADD CONSTRAINT "_departments_v_blocks_built_in_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_blocks_text_band" ADD CONSTRAINT "_departments_v_blocks_text_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_blocks_picture_band" ADD CONSTRAINT "_departments_v_blocks_picture_band_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_departments_v_blocks_picture_band" ADD CONSTRAINT "_departments_v_blocks_picture_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_blocks_cards_band_cards" ADD CONSTRAINT "_departments_v_blocks_cards_band_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v_blocks_cards_band"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_blocks_cards_band" ADD CONSTRAINT "_departments_v_blocks_cards_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programmes_blocks_built_in" ADD CONSTRAINT "programmes_blocks_built_in_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programmes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programmes_blocks_text_band" ADD CONSTRAINT "programmes_blocks_text_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programmes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programmes_blocks_picture_band" ADD CONSTRAINT "programmes_blocks_picture_band_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "programmes_blocks_picture_band" ADD CONSTRAINT "programmes_blocks_picture_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programmes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programmes_blocks_cards_band_cards" ADD CONSTRAINT "programmes_blocks_cards_band_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programmes_blocks_cards_band"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "programmes_blocks_cards_band" ADD CONSTRAINT "programmes_blocks_cards_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."programmes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programmes_v_blocks_built_in" ADD CONSTRAINT "_programmes_v_blocks_built_in_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programmes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programmes_v_blocks_text_band" ADD CONSTRAINT "_programmes_v_blocks_text_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programmes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programmes_v_blocks_picture_band" ADD CONSTRAINT "_programmes_v_blocks_picture_band_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_programmes_v_blocks_picture_band" ADD CONSTRAINT "_programmes_v_blocks_picture_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programmes_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programmes_v_blocks_cards_band_cards" ADD CONSTRAINT "_programmes_v_blocks_cards_band_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programmes_v_blocks_cards_band"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_programmes_v_blocks_cards_band" ADD CONSTRAINT "_programmes_v_blocks_cards_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_programmes_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "departments_blocks_built_in_order_idx" ON "departments_blocks_built_in" USING btree ("_order");
  CREATE INDEX "departments_blocks_built_in_parent_id_idx" ON "departments_blocks_built_in" USING btree ("_parent_id");
  CREATE INDEX "departments_blocks_built_in_path_idx" ON "departments_blocks_built_in" USING btree ("_path");
  CREATE INDEX "departments_blocks_text_band_order_idx" ON "departments_blocks_text_band" USING btree ("_order");
  CREATE INDEX "departments_blocks_text_band_parent_id_idx" ON "departments_blocks_text_band" USING btree ("_parent_id");
  CREATE INDEX "departments_blocks_text_band_path_idx" ON "departments_blocks_text_band" USING btree ("_path");
  CREATE INDEX "departments_blocks_picture_band_order_idx" ON "departments_blocks_picture_band" USING btree ("_order");
  CREATE INDEX "departments_blocks_picture_band_parent_id_idx" ON "departments_blocks_picture_band" USING btree ("_parent_id");
  CREATE INDEX "departments_blocks_picture_band_path_idx" ON "departments_blocks_picture_band" USING btree ("_path");
  CREATE INDEX "departments_blocks_picture_band_picture_idx" ON "departments_blocks_picture_band" USING btree ("picture_id");
  CREATE INDEX "departments_blocks_cards_band_cards_order_idx" ON "departments_blocks_cards_band_cards" USING btree ("_order");
  CREATE INDEX "departments_blocks_cards_band_cards_parent_id_idx" ON "departments_blocks_cards_band_cards" USING btree ("_parent_id");
  CREATE INDEX "departments_blocks_cards_band_order_idx" ON "departments_blocks_cards_band" USING btree ("_order");
  CREATE INDEX "departments_blocks_cards_band_parent_id_idx" ON "departments_blocks_cards_band" USING btree ("_parent_id");
  CREATE INDEX "departments_blocks_cards_band_path_idx" ON "departments_blocks_cards_band" USING btree ("_path");
  CREATE INDEX "_departments_v_blocks_built_in_order_idx" ON "_departments_v_blocks_built_in" USING btree ("_order");
  CREATE INDEX "_departments_v_blocks_built_in_parent_id_idx" ON "_departments_v_blocks_built_in" USING btree ("_parent_id");
  CREATE INDEX "_departments_v_blocks_built_in_path_idx" ON "_departments_v_blocks_built_in" USING btree ("_path");
  CREATE INDEX "_departments_v_blocks_text_band_order_idx" ON "_departments_v_blocks_text_band" USING btree ("_order");
  CREATE INDEX "_departments_v_blocks_text_band_parent_id_idx" ON "_departments_v_blocks_text_band" USING btree ("_parent_id");
  CREATE INDEX "_departments_v_blocks_text_band_path_idx" ON "_departments_v_blocks_text_band" USING btree ("_path");
  CREATE INDEX "_departments_v_blocks_picture_band_order_idx" ON "_departments_v_blocks_picture_band" USING btree ("_order");
  CREATE INDEX "_departments_v_blocks_picture_band_parent_id_idx" ON "_departments_v_blocks_picture_band" USING btree ("_parent_id");
  CREATE INDEX "_departments_v_blocks_picture_band_path_idx" ON "_departments_v_blocks_picture_band" USING btree ("_path");
  CREATE INDEX "_departments_v_blocks_picture_band_picture_idx" ON "_departments_v_blocks_picture_band" USING btree ("picture_id");
  CREATE INDEX "_departments_v_blocks_cards_band_cards_order_idx" ON "_departments_v_blocks_cards_band_cards" USING btree ("_order");
  CREATE INDEX "_departments_v_blocks_cards_band_cards_parent_id_idx" ON "_departments_v_blocks_cards_band_cards" USING btree ("_parent_id");
  CREATE INDEX "_departments_v_blocks_cards_band_order_idx" ON "_departments_v_blocks_cards_band" USING btree ("_order");
  CREATE INDEX "_departments_v_blocks_cards_band_parent_id_idx" ON "_departments_v_blocks_cards_band" USING btree ("_parent_id");
  CREATE INDEX "_departments_v_blocks_cards_band_path_idx" ON "_departments_v_blocks_cards_band" USING btree ("_path");
  CREATE INDEX "programmes_blocks_built_in_order_idx" ON "programmes_blocks_built_in" USING btree ("_order");
  CREATE INDEX "programmes_blocks_built_in_parent_id_idx" ON "programmes_blocks_built_in" USING btree ("_parent_id");
  CREATE INDEX "programmes_blocks_built_in_path_idx" ON "programmes_blocks_built_in" USING btree ("_path");
  CREATE INDEX "programmes_blocks_text_band_order_idx" ON "programmes_blocks_text_band" USING btree ("_order");
  CREATE INDEX "programmes_blocks_text_band_parent_id_idx" ON "programmes_blocks_text_band" USING btree ("_parent_id");
  CREATE INDEX "programmes_blocks_text_band_path_idx" ON "programmes_blocks_text_band" USING btree ("_path");
  CREATE INDEX "programmes_blocks_picture_band_order_idx" ON "programmes_blocks_picture_band" USING btree ("_order");
  CREATE INDEX "programmes_blocks_picture_band_parent_id_idx" ON "programmes_blocks_picture_band" USING btree ("_parent_id");
  CREATE INDEX "programmes_blocks_picture_band_path_idx" ON "programmes_blocks_picture_band" USING btree ("_path");
  CREATE INDEX "programmes_blocks_picture_band_picture_idx" ON "programmes_blocks_picture_band" USING btree ("picture_id");
  CREATE INDEX "programmes_blocks_cards_band_cards_order_idx" ON "programmes_blocks_cards_band_cards" USING btree ("_order");
  CREATE INDEX "programmes_blocks_cards_band_cards_parent_id_idx" ON "programmes_blocks_cards_band_cards" USING btree ("_parent_id");
  CREATE INDEX "programmes_blocks_cards_band_order_idx" ON "programmes_blocks_cards_band" USING btree ("_order");
  CREATE INDEX "programmes_blocks_cards_band_parent_id_idx" ON "programmes_blocks_cards_band" USING btree ("_parent_id");
  CREATE INDEX "programmes_blocks_cards_band_path_idx" ON "programmes_blocks_cards_band" USING btree ("_path");
  CREATE INDEX "_programmes_v_blocks_built_in_order_idx" ON "_programmes_v_blocks_built_in" USING btree ("_order");
  CREATE INDEX "_programmes_v_blocks_built_in_parent_id_idx" ON "_programmes_v_blocks_built_in" USING btree ("_parent_id");
  CREATE INDEX "_programmes_v_blocks_built_in_path_idx" ON "_programmes_v_blocks_built_in" USING btree ("_path");
  CREATE INDEX "_programmes_v_blocks_text_band_order_idx" ON "_programmes_v_blocks_text_band" USING btree ("_order");
  CREATE INDEX "_programmes_v_blocks_text_band_parent_id_idx" ON "_programmes_v_blocks_text_band" USING btree ("_parent_id");
  CREATE INDEX "_programmes_v_blocks_text_band_path_idx" ON "_programmes_v_blocks_text_band" USING btree ("_path");
  CREATE INDEX "_programmes_v_blocks_picture_band_order_idx" ON "_programmes_v_blocks_picture_band" USING btree ("_order");
  CREATE INDEX "_programmes_v_blocks_picture_band_parent_id_idx" ON "_programmes_v_blocks_picture_band" USING btree ("_parent_id");
  CREATE INDEX "_programmes_v_blocks_picture_band_path_idx" ON "_programmes_v_blocks_picture_band" USING btree ("_path");
  CREATE INDEX "_programmes_v_blocks_picture_band_picture_idx" ON "_programmes_v_blocks_picture_band" USING btree ("picture_id");
  CREATE INDEX "_programmes_v_blocks_cards_band_cards_order_idx" ON "_programmes_v_blocks_cards_band_cards" USING btree ("_order");
  CREATE INDEX "_programmes_v_blocks_cards_band_cards_parent_id_idx" ON "_programmes_v_blocks_cards_band_cards" USING btree ("_parent_id");
  CREATE INDEX "_programmes_v_blocks_cards_band_order_idx" ON "_programmes_v_blocks_cards_band" USING btree ("_order");
  CREATE INDEX "_programmes_v_blocks_cards_band_parent_id_idx" ON "_programmes_v_blocks_cards_band" USING btree ("_parent_id");
  CREATE INDEX "_programmes_v_blocks_cards_band_path_idx" ON "_programmes_v_blocks_cards_band" USING btree ("_path");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "departments_blocks_built_in" CASCADE;
  DROP TABLE "departments_blocks_text_band" CASCADE;
  DROP TABLE "departments_blocks_picture_band" CASCADE;
  DROP TABLE "departments_blocks_cards_band_cards" CASCADE;
  DROP TABLE "departments_blocks_cards_band" CASCADE;
  DROP TABLE "_departments_v_blocks_built_in" CASCADE;
  DROP TABLE "_departments_v_blocks_text_band" CASCADE;
  DROP TABLE "_departments_v_blocks_picture_band" CASCADE;
  DROP TABLE "_departments_v_blocks_cards_band_cards" CASCADE;
  DROP TABLE "_departments_v_blocks_cards_band" CASCADE;
  DROP TABLE "programmes_blocks_built_in" CASCADE;
  DROP TABLE "programmes_blocks_text_band" CASCADE;
  DROP TABLE "programmes_blocks_picture_band" CASCADE;
  DROP TABLE "programmes_blocks_cards_band_cards" CASCADE;
  DROP TABLE "programmes_blocks_cards_band" CASCADE;
  DROP TABLE "_programmes_v_blocks_built_in" CASCADE;
  DROP TABLE "_programmes_v_blocks_text_band" CASCADE;
  DROP TABLE "_programmes_v_blocks_picture_band" CASCADE;
  DROP TABLE "_programmes_v_blocks_cards_band_cards" CASCADE;
  DROP TABLE "_programmes_v_blocks_cards_band" CASCADE;
  DROP TYPE "public"."enum_departments_blocks_built_in_band";
  DROP TYPE "public"."enum_departments_blocks_text_band_tone";
  DROP TYPE "public"."enum__departments_v_blocks_built_in_band";
  DROP TYPE "public"."enum__departments_v_blocks_text_band_tone";
  DROP TYPE "public"."enum_programmes_blocks_built_in_band";
  DROP TYPE "public"."enum_programmes_blocks_text_band_tone";
  DROP TYPE "public"."enum__programmes_v_blocks_built_in_band";
  DROP TYPE "public"."enum__programmes_v_blocks_text_band_tone";`)
}
