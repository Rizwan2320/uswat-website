import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_admission_calculators_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__admission_calculators_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__admission_calculators_v_published_locale" AS ENUM('en', 'ur');
  CREATE TABLE "admission_calculators_merit_parts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"weight" numeric
  );
  
  CREATE TABLE "admission_calculators_fee_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"semesters" numeric DEFAULT 8,
  	"admission" numeric DEFAULT 0,
  	"tuition" numeric DEFAULT 0,
  	"other" numeric DEFAULT 0
  );
  
  CREATE TABLE "admission_calculators" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"merit_verified" boolean DEFAULT false,
  	"merit_source" varchar,
  	"merit_verified_at" timestamp(3) with time zone,
  	"fees_verified" boolean DEFAULT false,
  	"fees_source" varchar,
  	"fees_verified_at" timestamp(3) with time zone,
  	"_status" "enum_admission_calculators_status" DEFAULT 'draft',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "_admission_calculators_v_version_merit_parts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"weight" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_admission_calculators_v_version_fee_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"semesters" numeric DEFAULT 8,
  	"admission" numeric DEFAULT 0,
  	"tuition" numeric DEFAULT 0,
  	"other" numeric DEFAULT 0,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_admission_calculators_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"version_merit_verified" boolean DEFAULT false,
  	"version_merit_source" varchar,
  	"version_merit_verified_at" timestamp(3) with time zone,
  	"version_fees_verified" boolean DEFAULT false,
  	"version_fees_source" varchar,
  	"version_fees_verified_at" timestamp(3) with time zone,
  	"version__status" "enum__admission_calculators_v_version_status" DEFAULT 'draft',
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"snapshot" boolean,
  	"published_locale" "enum__admission_calculators_v_published_locale",
  	"latest" boolean
  );
  
  ALTER TABLE "admission_calculators_merit_parts" ADD CONSTRAINT "admission_calculators_merit_parts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."admission_calculators"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "admission_calculators_fee_rows" ADD CONSTRAINT "admission_calculators_fee_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."admission_calculators"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_admission_calculators_v_version_merit_parts" ADD CONSTRAINT "_admission_calculators_v_version_merit_parts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_admission_calculators_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_admission_calculators_v_version_fee_rows" ADD CONSTRAINT "_admission_calculators_v_version_fee_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_admission_calculators_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "admission_calculators_merit_parts_order_idx" ON "admission_calculators_merit_parts" USING btree ("_order");
  CREATE INDEX "admission_calculators_merit_parts_parent_id_idx" ON "admission_calculators_merit_parts" USING btree ("_parent_id");
  CREATE INDEX "admission_calculators_fee_rows_order_idx" ON "admission_calculators_fee_rows" USING btree ("_order");
  CREATE INDEX "admission_calculators_fee_rows_parent_id_idx" ON "admission_calculators_fee_rows" USING btree ("_parent_id");
  CREATE INDEX "admission_calculators__status_idx" ON "admission_calculators" USING btree ("_status");
  CREATE INDEX "_admission_calculators_v_version_merit_parts_order_idx" ON "_admission_calculators_v_version_merit_parts" USING btree ("_order");
  CREATE INDEX "_admission_calculators_v_version_merit_parts_parent_id_idx" ON "_admission_calculators_v_version_merit_parts" USING btree ("_parent_id");
  CREATE INDEX "_admission_calculators_v_version_fee_rows_order_idx" ON "_admission_calculators_v_version_fee_rows" USING btree ("_order");
  CREATE INDEX "_admission_calculators_v_version_fee_rows_parent_id_idx" ON "_admission_calculators_v_version_fee_rows" USING btree ("_parent_id");
  CREATE INDEX "_admission_calculators_v_version_version__status_idx" ON "_admission_calculators_v" USING btree ("version__status");
  CREATE INDEX "_admission_calculators_v_created_at_idx" ON "_admission_calculators_v" USING btree ("created_at");
  CREATE INDEX "_admission_calculators_v_updated_at_idx" ON "_admission_calculators_v" USING btree ("updated_at");
  CREATE INDEX "_admission_calculators_v_snapshot_idx" ON "_admission_calculators_v" USING btree ("snapshot");
  CREATE INDEX "_admission_calculators_v_published_locale_idx" ON "_admission_calculators_v" USING btree ("published_locale");
  CREATE INDEX "_admission_calculators_v_latest_idx" ON "_admission_calculators_v" USING btree ("latest");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "admission_calculators_merit_parts" CASCADE;
  DROP TABLE "admission_calculators_fee_rows" CASCADE;
  DROP TABLE "admission_calculators" CASCADE;
  DROP TABLE "_admission_calculators_v_version_merit_parts" CASCADE;
  DROP TABLE "_admission_calculators_v_version_fee_rows" CASCADE;
  DROP TABLE "_admission_calculators_v" CASCADE;
  DROP TYPE "public"."enum_admission_calculators_status";
  DROP TYPE "public"."enum__admission_calculators_v_version_status";
  DROP TYPE "public"."enum__admission_calculators_v_published_locale";`)
}
