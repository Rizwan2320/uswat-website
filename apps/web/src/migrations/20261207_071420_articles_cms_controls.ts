import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "articles" ADD COLUMN "hidden_on_site" boolean DEFAULT false;
  ALTER TABLE "articles" ADD COLUMN "hidden_note" varchar;
  ALTER TABLE "home_content" ADD COLUMN "faculty_articles_band_title" varchar;
  ALTER TABLE "home_content" ADD COLUMN "faculty_articles_band_title_ur" varchar;
  ALTER TABLE "home_content" ADD COLUMN "faculty_articles_page_title" varchar;
  ALTER TABLE "home_content" ADD COLUMN "faculty_articles_page_intro" varchar;
  ALTER TABLE "_home_content_v" ADD COLUMN "version_faculty_articles_band_title" varchar;
  ALTER TABLE "_home_content_v" ADD COLUMN "version_faculty_articles_band_title_ur" varchar;
  ALTER TABLE "_home_content_v" ADD COLUMN "version_faculty_articles_page_title" varchar;
  ALTER TABLE "_home_content_v" ADD COLUMN "version_faculty_articles_page_intro" varchar;
  CREATE INDEX "articles_hidden_on_site_idx" ON "articles" USING btree ("hidden_on_site");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "articles_hidden_on_site_idx";
  ALTER TABLE "articles" DROP COLUMN "hidden_on_site";
  ALTER TABLE "articles" DROP COLUMN "hidden_note";
  ALTER TABLE "home_content" DROP COLUMN "faculty_articles_band_title";
  ALTER TABLE "home_content" DROP COLUMN "faculty_articles_band_title_ur";
  ALTER TABLE "home_content" DROP COLUMN "faculty_articles_page_title";
  ALTER TABLE "home_content" DROP COLUMN "faculty_articles_page_intro";
  ALTER TABLE "_home_content_v" DROP COLUMN "version_faculty_articles_band_title";
  ALTER TABLE "_home_content_v" DROP COLUMN "version_faculty_articles_band_title_ur";
  ALTER TABLE "_home_content_v" DROP COLUMN "version_faculty_articles_page_title";
  ALTER TABLE "_home_content_v" DROP COLUMN "version_faculty_articles_page_intro";`)
}
