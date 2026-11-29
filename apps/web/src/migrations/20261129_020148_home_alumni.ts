import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "home_content_alumni_works" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"name" varchar,
  	"department" varchar,
  	"year" numeric,
  	"title" varchar,
  	"summary" varchar,
  	"link" varchar
  );
  
  CREATE TABLE "_home_content_v_version_alumni_works" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"photo_id" integer,
  	"name" varchar,
  	"department" varchar,
  	"year" numeric,
  	"title" varchar,
  	"summary" varchar,
  	"link" varchar,
  	"_uuid" varchar
  );
  
  ALTER TABLE "home_content" ADD COLUMN "alumni_heading" varchar;
  ALTER TABLE "home_content" ADD COLUMN "alumni_intro" varchar;
  ALTER TABLE "_home_content_v" ADD COLUMN "version_alumni_heading" varchar;
  ALTER TABLE "_home_content_v" ADD COLUMN "version_alumni_intro" varchar;
  ALTER TABLE "home_content_alumni_works" ADD CONSTRAINT "home_content_alumni_works_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "home_content_alumni_works" ADD CONSTRAINT "home_content_alumni_works_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."home_content"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_home_content_v_version_alumni_works" ADD CONSTRAINT "_home_content_v_version_alumni_works_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_home_content_v_version_alumni_works" ADD CONSTRAINT "_home_content_v_version_alumni_works_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_home_content_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "home_content_alumni_works_order_idx" ON "home_content_alumni_works" USING btree ("_order");
  CREATE INDEX "home_content_alumni_works_parent_id_idx" ON "home_content_alumni_works" USING btree ("_parent_id");
  CREATE INDEX "home_content_alumni_works_photo_idx" ON "home_content_alumni_works" USING btree ("photo_id");
  CREATE INDEX "_home_content_v_version_alumni_works_order_idx" ON "_home_content_v_version_alumni_works" USING btree ("_order");
  CREATE INDEX "_home_content_v_version_alumni_works_parent_id_idx" ON "_home_content_v_version_alumni_works" USING btree ("_parent_id");
  CREATE INDEX "_home_content_v_version_alumni_works_photo_idx" ON "_home_content_v_version_alumni_works" USING btree ("photo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "home_content_alumni_works" CASCADE;
  DROP TABLE "_home_content_v_version_alumni_works" CASCADE;
  ALTER TABLE "home_content" DROP COLUMN "alumni_heading";
  ALTER TABLE "home_content" DROP COLUMN "alumni_intro";
  ALTER TABLE "_home_content_v" DROP COLUMN "version_alumni_heading";
  ALTER TABLE "_home_content_v" DROP COLUMN "version_alumni_intro";`)
}
