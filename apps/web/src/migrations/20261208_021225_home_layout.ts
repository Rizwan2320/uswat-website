import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_home_content_blocks_built_in_band" AS ENUM('leadership', 'admissions', 'portals', 'announcements', 'news', 'faculty', 'alumni');
  CREATE TYPE "public"."enum_home_content_blocks_text_band_tone" AS ENUM('light', 'green');
  CREATE TYPE "public"."enum__home_content_v_blocks_built_in_band" AS ENUM('leadership', 'admissions', 'portals', 'announcements', 'news', 'faculty', 'alumni');
  CREATE TYPE "public"."enum__home_content_v_blocks_text_band_tone" AS ENUM('light', 'green');
  CREATE TABLE "home_content_blocks_built_in" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"band" "enum_home_content_blocks_built_in_band",
  	"block_name" varchar
  );
  
  CREATE TABLE "home_content_blocks_text_band" (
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
  	"tone" "enum_home_content_blocks_text_band_tone" DEFAULT 'light',
  	"block_name" varchar
  );
  
  CREATE TABLE "home_content_blocks_picture_band" (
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
  
  CREATE TABLE "home_content_blocks_cards_band_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"title_ur" varchar,
  	"text" varchar,
  	"text_ur" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "home_content_blocks_cards_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_content_v_blocks_built_in" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"band" "enum__home_content_v_blocks_built_in_band",
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_content_v_blocks_text_band" (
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
  	"tone" "enum__home_content_v_blocks_text_band_tone" DEFAULT 'light',
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_home_content_v_blocks_picture_band" (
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
  
  CREATE TABLE "_home_content_v_blocks_cards_band_cards" (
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
  
  CREATE TABLE "_home_content_v_blocks_cards_band" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"heading_ur" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  ALTER TABLE "home_content_blocks_built_in" ADD CONSTRAINT "home_content_blocks_built_in_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_content_blocks_text_band" ADD CONSTRAINT "home_content_blocks_text_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_content_blocks_picture_band" ADD CONSTRAINT "home_content_blocks_picture_band_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "home_content_blocks_picture_band" ADD CONSTRAINT "home_content_blocks_picture_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_content_blocks_cards_band_cards" ADD CONSTRAINT "home_content_blocks_cards_band_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_content_blocks_cards_band"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_content_blocks_cards_band" ADD CONSTRAINT "home_content_blocks_cards_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_content_v_blocks_built_in" ADD CONSTRAINT "_home_content_v_blocks_built_in_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_content_v_blocks_text_band" ADD CONSTRAINT "_home_content_v_blocks_text_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_content_v_blocks_picture_band" ADD CONSTRAINT "_home_content_v_blocks_picture_band_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_home_content_v_blocks_picture_band" ADD CONSTRAINT "_home_content_v_blocks_picture_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_content_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_content_v_blocks_cards_band_cards" ADD CONSTRAINT "_home_content_v_blocks_cards_band_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_content_v_blocks_cards_band"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_content_v_blocks_cards_band" ADD CONSTRAINT "_home_content_v_blocks_cards_band_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_content_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "home_content_blocks_built_in_order_idx" ON "home_content_blocks_built_in" USING btree ("_order");
  CREATE INDEX "home_content_blocks_built_in_parent_id_idx" ON "home_content_blocks_built_in" USING btree ("_parent_id");
  CREATE INDEX "home_content_blocks_built_in_path_idx" ON "home_content_blocks_built_in" USING btree ("_path");
  CREATE INDEX "home_content_blocks_text_band_order_idx" ON "home_content_blocks_text_band" USING btree ("_order");
  CREATE INDEX "home_content_blocks_text_band_parent_id_idx" ON "home_content_blocks_text_band" USING btree ("_parent_id");
  CREATE INDEX "home_content_blocks_text_band_path_idx" ON "home_content_blocks_text_band" USING btree ("_path");
  CREATE INDEX "home_content_blocks_picture_band_order_idx" ON "home_content_blocks_picture_band" USING btree ("_order");
  CREATE INDEX "home_content_blocks_picture_band_parent_id_idx" ON "home_content_blocks_picture_band" USING btree ("_parent_id");
  CREATE INDEX "home_content_blocks_picture_band_path_idx" ON "home_content_blocks_picture_band" USING btree ("_path");
  CREATE INDEX "home_content_blocks_picture_band_picture_idx" ON "home_content_blocks_picture_band" USING btree ("picture_id");
  CREATE INDEX "home_content_blocks_cards_band_cards_order_idx" ON "home_content_blocks_cards_band_cards" USING btree ("_order");
  CREATE INDEX "home_content_blocks_cards_band_cards_parent_id_idx" ON "home_content_blocks_cards_band_cards" USING btree ("_parent_id");
  CREATE INDEX "home_content_blocks_cards_band_order_idx" ON "home_content_blocks_cards_band" USING btree ("_order");
  CREATE INDEX "home_content_blocks_cards_band_parent_id_idx" ON "home_content_blocks_cards_band" USING btree ("_parent_id");
  CREATE INDEX "home_content_blocks_cards_band_path_idx" ON "home_content_blocks_cards_band" USING btree ("_path");
  CREATE INDEX "_home_content_v_blocks_built_in_order_idx" ON "_home_content_v_blocks_built_in" USING btree ("_order");
  CREATE INDEX "_home_content_v_blocks_built_in_parent_id_idx" ON "_home_content_v_blocks_built_in" USING btree ("_parent_id");
  CREATE INDEX "_home_content_v_blocks_built_in_path_idx" ON "_home_content_v_blocks_built_in" USING btree ("_path");
  CREATE INDEX "_home_content_v_blocks_text_band_order_idx" ON "_home_content_v_blocks_text_band" USING btree ("_order");
  CREATE INDEX "_home_content_v_blocks_text_band_parent_id_idx" ON "_home_content_v_blocks_text_band" USING btree ("_parent_id");
  CREATE INDEX "_home_content_v_blocks_text_band_path_idx" ON "_home_content_v_blocks_text_band" USING btree ("_path");
  CREATE INDEX "_home_content_v_blocks_picture_band_order_idx" ON "_home_content_v_blocks_picture_band" USING btree ("_order");
  CREATE INDEX "_home_content_v_blocks_picture_band_parent_id_idx" ON "_home_content_v_blocks_picture_band" USING btree ("_parent_id");
  CREATE INDEX "_home_content_v_blocks_picture_band_path_idx" ON "_home_content_v_blocks_picture_band" USING btree ("_path");
  CREATE INDEX "_home_content_v_blocks_picture_band_picture_idx" ON "_home_content_v_blocks_picture_band" USING btree ("picture_id");
  CREATE INDEX "_home_content_v_blocks_cards_band_cards_order_idx" ON "_home_content_v_blocks_cards_band_cards" USING btree ("_order");
  CREATE INDEX "_home_content_v_blocks_cards_band_cards_parent_id_idx" ON "_home_content_v_blocks_cards_band_cards" USING btree ("_parent_id");
  CREATE INDEX "_home_content_v_blocks_cards_band_order_idx" ON "_home_content_v_blocks_cards_band" USING btree ("_order");
  CREATE INDEX "_home_content_v_blocks_cards_band_parent_id_idx" ON "_home_content_v_blocks_cards_band" USING btree ("_parent_id");
  CREATE INDEX "_home_content_v_blocks_cards_band_path_idx" ON "_home_content_v_blocks_cards_band" USING btree ("_path");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "home_content_blocks_built_in" CASCADE;
  DROP TABLE "home_content_blocks_text_band" CASCADE;
  DROP TABLE "home_content_blocks_picture_band" CASCADE;
  DROP TABLE "home_content_blocks_cards_band_cards" CASCADE;
  DROP TABLE "home_content_blocks_cards_band" CASCADE;
  DROP TABLE "_home_content_v_blocks_built_in" CASCADE;
  DROP TABLE "_home_content_v_blocks_text_band" CASCADE;
  DROP TABLE "_home_content_v_blocks_picture_band" CASCADE;
  DROP TABLE "_home_content_v_blocks_cards_band_cards" CASCADE;
  DROP TABLE "_home_content_v_blocks_cards_band" CASCADE;
  DROP TYPE "public"."enum_home_content_blocks_built_in_band";
  DROP TYPE "public"."enum_home_content_blocks_text_band_tone";
  DROP TYPE "public"."enum__home_content_v_blocks_built_in_band";
  DROP TYPE "public"."enum__home_content_v_blocks_text_band_tone";`)
}
