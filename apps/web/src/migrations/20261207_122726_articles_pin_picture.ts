import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" ADD COLUMN "pinned_to_home" boolean DEFAULT false;
  ALTER TABLE "articles" ADD COLUMN "picture_id" integer;
  ALTER TABLE "articles" ADD CONSTRAINT "articles_picture_id_media_id_fk" FOREIGN KEY ("picture_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "articles_pinned_to_home_idx" ON "articles" USING btree ("pinned_to_home");
  CREATE INDEX "articles_picture_idx" ON "articles" USING btree ("picture_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" DROP CONSTRAINT "articles_picture_id_media_id_fk";
  
  DROP INDEX "articles_pinned_to_home_idx";
  DROP INDEX "articles_picture_idx";
  ALTER TABLE "articles" DROP COLUMN "pinned_to_home";
  ALTER TABLE "articles" DROP COLUMN "picture_id";`)
}
