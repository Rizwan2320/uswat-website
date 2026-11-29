import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "home_content_alumni_works_abstract" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "home_content_alumni_works_keywords" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"word" varchar
  );
  
  CREATE TABLE "_home_content_v_version_alumni_works_abstract" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_home_content_v_version_alumni_works_keywords" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"word" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "home_content_alumni_works" ADD COLUMN "slug" varchar;
  ALTER TABLE "_home_content_v_version_alumni_works" ADD COLUMN "slug" varchar;
  ALTER TABLE "home_content_alumni_works_abstract" ADD CONSTRAINT "home_content_alumni_works_abstract_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_content_alumni_works"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "home_content_alumni_works_keywords" ADD CONSTRAINT "home_content_alumni_works_keywords_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_content_alumni_works"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_content_v_version_alumni_works_abstract" ADD CONSTRAINT "_home_content_v_version_alumni_works_abstract_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_content_v_version_alumni_works"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_content_v_version_alumni_works_keywords" ADD CONSTRAINT "_home_content_v_version_alumni_works_keywords_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_content_v_version_alumni_works"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "home_content_alumni_works_abstract_order_idx" ON "home_content_alumni_works_abstract" USING btree ("_order");
  CREATE INDEX "home_content_alumni_works_abstract_parent_id_idx" ON "home_content_alumni_works_abstract" USING btree ("_parent_id");
  CREATE INDEX "home_content_alumni_works_keywords_order_idx" ON "home_content_alumni_works_keywords" USING btree ("_order");
  CREATE INDEX "home_content_alumni_works_keywords_parent_id_idx" ON "home_content_alumni_works_keywords" USING btree ("_parent_id");
  CREATE INDEX "_home_content_v_version_alumni_works_abstract_order_idx" ON "_home_content_v_version_alumni_works_abstract" USING btree ("_order");
  CREATE INDEX "_home_content_v_version_alumni_works_abstract_parent_id_idx" ON "_home_content_v_version_alumni_works_abstract" USING btree ("_parent_id");
  CREATE INDEX "_home_content_v_version_alumni_works_keywords_order_idx" ON "_home_content_v_version_alumni_works_keywords" USING btree ("_order");
  CREATE INDEX "_home_content_v_version_alumni_works_keywords_parent_id_idx" ON "_home_content_v_version_alumni_works_keywords" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "home_content_alumni_works_abstract" CASCADE;
  DROP TABLE "home_content_alumni_works_keywords" CASCADE;
  DROP TABLE "_home_content_v_version_alumni_works_abstract" CASCADE;
  DROP TABLE "_home_content_v_version_alumni_works_keywords" CASCADE;
  ALTER TABLE "home_content_alumni_works" DROP COLUMN "slug";
  ALTER TABLE "_home_content_v_version_alumni_works" DROP COLUMN "slug";`)
}
