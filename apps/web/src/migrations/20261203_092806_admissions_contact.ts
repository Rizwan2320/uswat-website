import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_admissions_contact_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__admissions_contact_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__admissions_contact_v_published_locale" AS ENUM('en', 'ur');
  CREATE TABLE "admissions_contact" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"whatsapp_number" varchar,
  	"greeting" varchar DEFAULT 'Assalam o Alaikum, I have a question about admissions at the University of Swat.',
  	"hours" varchar,
  	"source" varchar,
  	"verified_at" timestamp(3) with time zone,
  	"_status" "enum_admissions_contact_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_admissions_contact_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_whatsapp_number" varchar,
  	"version_greeting" varchar DEFAULT 'Assalam o Alaikum, I have a question about admissions at the University of Swat.',
  	"version_hours" varchar,
  	"version_source" varchar,
  	"version_verified_at" timestamp(3) with time zone,
  	"version__status" "enum__admissions_contact_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__admissions_contact_v_published_locale",
  	"latest" boolean
  );
  
  CREATE INDEX "admissions_contact__status_idx" ON "admissions_contact" USING btree ("_status");
  CREATE INDEX "_admissions_contact_v_version_version__status_idx" ON "_admissions_contact_v" USING btree ("version__status");
  CREATE INDEX "_admissions_contact_v_created_at_idx" ON "_admissions_contact_v" USING btree ("created_at");
  CREATE INDEX "_admissions_contact_v_updated_at_idx" ON "_admissions_contact_v" USING btree ("updated_at");
  CREATE INDEX "_admissions_contact_v_snapshot_idx" ON "_admissions_contact_v" USING btree ("snapshot");
  CREATE INDEX "_admissions_contact_v_published_locale_idx" ON "_admissions_contact_v" USING btree ("published_locale");
  CREATE INDEX "_admissions_contact_v_latest_idx" ON "_admissions_contact_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "admissions_contact" CASCADE;
  DROP TABLE "_admissions_contact_v" CASCADE;
  DROP TYPE "public"."enum_admissions_contact_status";
  DROP TYPE "public"."enum__admissions_contact_v_version_status";
  DROP TYPE "public"."enum__admissions_contact_v_published_locale";`)
}
