import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_department_team_role" AS ENUM('coordinator', 'member');
  CREATE TYPE "public"."enum__department_team_v_role" AS ENUM('coordinator', 'member');
  CREATE TABLE "department_team" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"role" "enum_department_team_role" DEFAULT 'member',
  	"photo_id" integer
  );
  
  CREATE TABLE "department_team_locales" (
  	"name" varchar,
  	"role_label" varchar,
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "departments_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"programmes_id" integer
  );
  
  CREATE TABLE "_department_team_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"role" "enum__department_team_v_role" DEFAULT 'member',
  	"photo_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_department_team_v_locales" (
  	"name" varchar,
  	"role_label" varchar,
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_departments_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"programmes_id" integer
  );
  
  ALTER TABLE "department_team" ADD CONSTRAINT "department_team_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "department_team" ADD CONSTRAINT "department_team_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "department_team_locales" ADD CONSTRAINT "department_team_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."department_team"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "departments_rels" ADD CONSTRAINT "departments_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "departments_rels" ADD CONSTRAINT "departments_rels_programmes_fk" FOREIGN KEY ("programmes_id") REFERENCES "public"."programmes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_department_team_v" ADD CONSTRAINT "_department_team_v_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_department_team_v" ADD CONSTRAINT "_department_team_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_departments_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_department_team_v_locales" ADD CONSTRAINT "_department_team_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_department_team_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_rels" ADD CONSTRAINT "_departments_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_departments_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_departments_v_rels" ADD CONSTRAINT "_departments_v_rels_programmes_fk" FOREIGN KEY ("programmes_id") REFERENCES "public"."programmes"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "department_team_order_idx" ON "department_team" USING btree ("_order");
  CREATE INDEX "department_team_parent_id_idx" ON "department_team" USING btree ("_parent_id");
  CREATE INDEX "department_team_photo_idx" ON "department_team" USING btree ("photo_id");
  CREATE UNIQUE INDEX "department_team_locales_locale_parent_id_unique" ON "department_team_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "department_team_locales_parent_id_idx" ON "department_team_locales" USING btree ("_parent_id");
  CREATE INDEX "departments_rels_order_idx" ON "departments_rels" USING btree ("order");
  CREATE INDEX "departments_rels_parent_idx" ON "departments_rels" USING btree ("parent_id");
  CREATE INDEX "departments_rels_path_idx" ON "departments_rels" USING btree ("path");
  CREATE INDEX "departments_rels_programmes_id_idx" ON "departments_rels" USING btree ("programmes_id");
  CREATE INDEX "_department_team_v_order_idx" ON "_department_team_v" USING btree ("_order");
  CREATE INDEX "_department_team_v_parent_id_idx" ON "_department_team_v" USING btree ("_parent_id");
  CREATE INDEX "_department_team_v_photo_idx" ON "_department_team_v" USING btree ("photo_id");
  CREATE UNIQUE INDEX "_department_team_v_locales_locale_parent_id_unique" ON "_department_team_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_department_team_v_locales_parent_id_idx" ON "_department_team_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_departments_v_rels_order_idx" ON "_departments_v_rels" USING btree ("order");
  CREATE INDEX "_departments_v_rels_parent_idx" ON "_departments_v_rels" USING btree ("parent_id");
  CREATE INDEX "_departments_v_rels_path_idx" ON "_departments_v_rels" USING btree ("path");
  CREATE INDEX "_departments_v_rels_programmes_id_idx" ON "_departments_v_rels" USING btree ("programmes_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "department_team" CASCADE;
  DROP TABLE "department_team_locales" CASCADE;
  DROP TABLE "departments_rels" CASCADE;
  DROP TABLE "_department_team_v" CASCADE;
  DROP TABLE "_department_team_v_locales" CASCADE;
  DROP TABLE "_departments_v_rels" CASCADE;
  DROP TYPE "public"."enum_department_team_role";
  DROP TYPE "public"."enum__department_team_v_role";`)
}
