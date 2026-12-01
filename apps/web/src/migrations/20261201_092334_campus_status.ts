import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_campus_status_situation" AS ENUM('open', 'closed', 'lateStart', 'online', 'exams', 'reduced');
  CREATE TYPE "public"."enum_campus_status_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__campus_status_v_version_situation" AS ENUM('open', 'closed', 'lateStart', 'online', 'exams', 'reduced');
  CREATE TYPE "public"."enum__campus_status_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__campus_status_v_published_locale" AS ENUM('en', 'ur');
  CREATE TABLE "campus_status" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"situation" "enum_campus_status_situation" DEFAULT 'open',
  	"message" varchar,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"link_label" varchar,
  	"link_url" varchar,
  	"_status" "enum_campus_status_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_campus_status_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_situation" "enum__campus_status_v_version_situation" DEFAULT 'open',
  	"version_message" varchar,
  	"version_starts_at" timestamp(3) with time zone,
  	"version_ends_at" timestamp(3) with time zone,
  	"version_link_label" varchar,
  	"version_link_url" varchar,
  	"version__status" "enum__campus_status_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__campus_status_v_published_locale",
  	"latest" boolean
  );
  
  CREATE INDEX "campus_status__status_idx" ON "campus_status" USING btree ("_status");
  CREATE INDEX "_campus_status_v_version_version__status_idx" ON "_campus_status_v" USING btree ("version__status");
  CREATE INDEX "_campus_status_v_created_at_idx" ON "_campus_status_v" USING btree ("created_at");
  CREATE INDEX "_campus_status_v_updated_at_idx" ON "_campus_status_v" USING btree ("updated_at");
  CREATE INDEX "_campus_status_v_snapshot_idx" ON "_campus_status_v" USING btree ("snapshot");
  CREATE INDEX "_campus_status_v_published_locale_idx" ON "_campus_status_v" USING btree ("published_locale");
  CREATE INDEX "_campus_status_v_latest_idx" ON "_campus_status_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "campus_status" CASCADE;
  DROP TABLE "_campus_status_v" CASCADE;
  DROP TYPE "public"."enum_campus_status_situation";
  DROP TYPE "public"."enum_campus_status_status";
  DROP TYPE "public"."enum__campus_status_v_version_situation";
  DROP TYPE "public"."enum__campus_status_v_version_status";
  DROP TYPE "public"."enum__campus_status_v_published_locale";`)
}
