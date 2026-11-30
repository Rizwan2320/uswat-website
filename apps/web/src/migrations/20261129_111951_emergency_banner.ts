import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_emergency_banner_kind" AS ENUM('notice', 'warning', 'emergency');
  CREATE TYPE "public"."enum_emergency_banner_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__emergency_banner_v_version_kind" AS ENUM('notice', 'warning', 'emergency');
  CREATE TYPE "public"."enum__emergency_banner_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__emergency_banner_v_published_locale" AS ENUM('en', 'ur');
  CREATE TABLE "emergency_banner" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"active" boolean DEFAULT false,
  	"kind" "enum_emergency_banner_kind" DEFAULT 'warning',
  	"heading" varchar,
  	"message" varchar,
  	"link_label" varchar,
  	"link_url" varchar,
  	"show_until" timestamp(3) with time zone,
  	"_status" "enum_emergency_banner_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_emergency_banner_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_active" boolean DEFAULT false,
  	"version_kind" "enum__emergency_banner_v_version_kind" DEFAULT 'warning',
  	"version_heading" varchar,
  	"version_message" varchar,
  	"version_link_label" varchar,
  	"version_link_url" varchar,
  	"version_show_until" timestamp(3) with time zone,
  	"version__status" "enum__emergency_banner_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__emergency_banner_v_published_locale",
  	"latest" boolean
  );
  
  CREATE INDEX "emergency_banner__status_idx" ON "emergency_banner" USING btree ("_status");
  CREATE INDEX "_emergency_banner_v_version_version__status_idx" ON "_emergency_banner_v" USING btree ("version__status");
  CREATE INDEX "_emergency_banner_v_created_at_idx" ON "_emergency_banner_v" USING btree ("created_at");
  CREATE INDEX "_emergency_banner_v_updated_at_idx" ON "_emergency_banner_v" USING btree ("updated_at");
  CREATE INDEX "_emergency_banner_v_snapshot_idx" ON "_emergency_banner_v" USING btree ("snapshot");
  CREATE INDEX "_emergency_banner_v_published_locale_idx" ON "_emergency_banner_v" USING btree ("published_locale");
  CREATE INDEX "_emergency_banner_v_latest_idx" ON "_emergency_banner_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "emergency_banner" CASCADE;
  DROP TABLE "_emergency_banner_v" CASCADE;
  DROP TYPE "public"."enum_emergency_banner_kind";
  DROP TYPE "public"."enum_emergency_banner_status";
  DROP TYPE "public"."enum__emergency_banner_v_version_kind";
  DROP TYPE "public"."enum__emergency_banner_v_version_status";
  DROP TYPE "public"."enum__emergency_banner_v_published_locale";`)
}
