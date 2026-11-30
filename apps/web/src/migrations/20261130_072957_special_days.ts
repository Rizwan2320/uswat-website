import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_special_days_level" AS ENUM('major', 'standard', 'quiet');
  CREATE TYPE "public"."enum_special_days_theme" AS ENUM('none', 'crescent', 'national', 'sparkle', 'learning', 'nature');
  CREATE TYPE "public"."enum_special_days_logo_style" AS ENUM('none', 'badge', 'custom');
  CREATE TYPE "public"."enum_special_days_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__special_days_v_version_level" AS ENUM('major', 'standard', 'quiet');
  CREATE TYPE "public"."enum__special_days_v_version_theme" AS ENUM('none', 'crescent', 'national', 'sparkle', 'learning', 'nature');
  CREATE TYPE "public"."enum__special_days_v_version_logo_style" AS ENUM('none', 'badge', 'custom');
  CREATE TYPE "public"."enum__special_days_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__special_days_v_published_locale" AS ENUM('en', 'ur');
  CREATE TABLE "special_days" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"level" "enum_special_days_level" DEFAULT 'standard',
  	"repeats" boolean DEFAULT false,
  	"month" numeric,
  	"day" numeric,
  	"length_days" numeric DEFAULT 1,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"tentative" boolean DEFAULT false,
  	"headline" varchar,
  	"message" varchar,
  	"photo_id" integer,
  	"theme" "enum_special_days_theme" DEFAULT 'none',
  	"logo_style" "enum_special_days_logo_style" DEFAULT 'none',
  	"logo_image_id" integer,
  	"ribbon_text" varchar,
  	"link_label" varchar,
  	"link_url" varchar,
  	"news_post_id" integer,
  	"popup_enabled" boolean DEFAULT false,
  	"popup_title" varchar,
  	"popup_message" varchar,
  	"footer_line" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"_status" "enum_special_days_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "_special_days_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_level" "enum__special_days_v_version_level" DEFAULT 'standard',
  	"version_repeats" boolean DEFAULT false,
  	"version_month" numeric,
  	"version_day" numeric,
  	"version_length_days" numeric DEFAULT 1,
  	"version_starts_at" timestamp(3) with time zone,
  	"version_ends_at" timestamp(3) with time zone,
  	"version_tentative" boolean DEFAULT false,
  	"version_headline" varchar,
  	"version_message" varchar,
  	"version_photo_id" integer,
  	"version_theme" "enum__special_days_v_version_theme" DEFAULT 'none',
  	"version_logo_style" "enum__special_days_v_version_logo_style" DEFAULT 'none',
  	"version_logo_image_id" integer,
  	"version_ribbon_text" varchar,
  	"version_link_label" varchar,
  	"version_link_url" varchar,
  	"version_news_post_id" integer,
  	"version_popup_enabled" boolean DEFAULT false,
  	"version_popup_title" varchar,
  	"version_popup_message" varchar,
  	"version_footer_line" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version__status" "enum__special_days_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__special_days_v_published_locale",
  	"latest" boolean
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "special_days_id" integer;
  ALTER TABLE "special_days" ADD CONSTRAINT "special_days_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "special_days" ADD CONSTRAINT "special_days_logo_image_id_media_id_fk" FOREIGN KEY ("logo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "special_days" ADD CONSTRAINT "special_days_news_post_id_posts_id_fk" FOREIGN KEY ("news_post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_special_days_v" ADD CONSTRAINT "_special_days_v_parent_id_special_days_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."special_days"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_special_days_v" ADD CONSTRAINT "_special_days_v_version_photo_id_media_id_fk" FOREIGN KEY ("version_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_special_days_v" ADD CONSTRAINT "_special_days_v_version_logo_image_id_media_id_fk" FOREIGN KEY ("version_logo_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_special_days_v" ADD CONSTRAINT "_special_days_v_version_news_post_id_posts_id_fk" FOREIGN KEY ("version_news_post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "special_days_photo_idx" ON "special_days" USING btree ("photo_id");
  CREATE INDEX "special_days_logo_image_idx" ON "special_days" USING btree ("logo_image_id");
  CREATE INDEX "special_days_news_post_idx" ON "special_days" USING btree ("news_post_id");
  CREATE INDEX "special_days_updated_at_idx" ON "special_days" USING btree ("updated_at");
  CREATE INDEX "special_days_created_at_idx" ON "special_days" USING btree ("created_at");
  CREATE INDEX "special_days__status_idx" ON "special_days" USING btree ("_status");
  CREATE INDEX "_special_days_v_parent_idx" ON "_special_days_v" USING btree ("parent_id");
  CREATE INDEX "_special_days_v_version_version_photo_idx" ON "_special_days_v" USING btree ("version_photo_id");
  CREATE INDEX "_special_days_v_version_version_logo_image_idx" ON "_special_days_v" USING btree ("version_logo_image_id");
  CREATE INDEX "_special_days_v_version_version_news_post_idx" ON "_special_days_v" USING btree ("version_news_post_id");
  CREATE INDEX "_special_days_v_version_version_updated_at_idx" ON "_special_days_v" USING btree ("version_updated_at");
  CREATE INDEX "_special_days_v_version_version_created_at_idx" ON "_special_days_v" USING btree ("version_created_at");
  CREATE INDEX "_special_days_v_version_version__status_idx" ON "_special_days_v" USING btree ("version__status");
  CREATE INDEX "_special_days_v_created_at_idx" ON "_special_days_v" USING btree ("created_at");
  CREATE INDEX "_special_days_v_updated_at_idx" ON "_special_days_v" USING btree ("updated_at");
  CREATE INDEX "_special_days_v_snapshot_idx" ON "_special_days_v" USING btree ("snapshot");
  CREATE INDEX "_special_days_v_published_locale_idx" ON "_special_days_v" USING btree ("published_locale");
  CREATE INDEX "_special_days_v_latest_idx" ON "_special_days_v" USING btree ("latest");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_special_days_fk" FOREIGN KEY ("special_days_id") REFERENCES "public"."special_days"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_special_days_id_idx" ON "payload_locked_documents_rels" USING btree ("special_days_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "special_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_special_days_v" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "special_days" CASCADE;
  DROP TABLE "_special_days_v" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_special_days_fk";
  
  DROP INDEX "payload_locked_documents_rels_special_days_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "special_days_id";
  DROP TYPE "public"."enum_special_days_level";
  DROP TYPE "public"."enum_special_days_theme";
  DROP TYPE "public"."enum_special_days_logo_style";
  DROP TYPE "public"."enum_special_days_status";
  DROP TYPE "public"."enum__special_days_v_version_level";
  DROP TYPE "public"."enum__special_days_v_version_theme";
  DROP TYPE "public"."enum__special_days_v_version_logo_style";
  DROP TYPE "public"."enum__special_days_v_version_status";
  DROP TYPE "public"."enum__special_days_v_published_locale";`)
}
