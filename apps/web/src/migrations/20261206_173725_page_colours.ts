import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "departments" ADD COLUMN "page_content_colours_green" varchar;
  ALTER TABLE "departments" ADD COLUMN "page_content_colours_yellow" varchar;
  ALTER TABLE "departments" ADD COLUMN "page_content_colours_maroon" varchar;
  ALTER TABLE "departments" ADD COLUMN "page_content_colours_background" varchar;
  ALTER TABLE "departments" ADD COLUMN "page_content_colours_card" varchar;
  ALTER TABLE "_departments_v" ADD COLUMN "version_page_content_colours_green" varchar;
  ALTER TABLE "_departments_v" ADD COLUMN "version_page_content_colours_yellow" varchar;
  ALTER TABLE "_departments_v" ADD COLUMN "version_page_content_colours_maroon" varchar;
  ALTER TABLE "_departments_v" ADD COLUMN "version_page_content_colours_background" varchar;
  ALTER TABLE "_departments_v" ADD COLUMN "version_page_content_colours_card" varchar;
  ALTER TABLE "programmes" ADD COLUMN "page_content_colours_green" varchar;
  ALTER TABLE "programmes" ADD COLUMN "page_content_colours_yellow" varchar;
  ALTER TABLE "programmes" ADD COLUMN "page_content_colours_maroon" varchar;
  ALTER TABLE "programmes" ADD COLUMN "page_content_colours_background" varchar;
  ALTER TABLE "programmes" ADD COLUMN "page_content_colours_card" varchar;
  ALTER TABLE "_programmes_v" ADD COLUMN "version_page_content_colours_green" varchar;
  ALTER TABLE "_programmes_v" ADD COLUMN "version_page_content_colours_yellow" varchar;
  ALTER TABLE "_programmes_v" ADD COLUMN "version_page_content_colours_maroon" varchar;
  ALTER TABLE "_programmes_v" ADD COLUMN "version_page_content_colours_background" varchar;
  ALTER TABLE "_programmes_v" ADD COLUMN "version_page_content_colours_card" varchar;
  ALTER TABLE "offices" ADD COLUMN "page_content_colours_green" varchar;
  ALTER TABLE "offices" ADD COLUMN "page_content_colours_yellow" varchar;
  ALTER TABLE "offices" ADD COLUMN "page_content_colours_maroon" varchar;
  ALTER TABLE "offices" ADD COLUMN "page_content_colours_background" varchar;
  ALTER TABLE "offices" ADD COLUMN "page_content_colours_card" varchar;
  ALTER TABLE "_offices_v" ADD COLUMN "version_page_content_colours_green" varchar;
  ALTER TABLE "_offices_v" ADD COLUMN "version_page_content_colours_yellow" varchar;
  ALTER TABLE "_offices_v" ADD COLUMN "version_page_content_colours_maroon" varchar;
  ALTER TABLE "_offices_v" ADD COLUMN "version_page_content_colours_background" varchar;
  ALTER TABLE "_offices_v" ADD COLUMN "version_page_content_colours_card" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "departments" DROP COLUMN "page_content_colours_green";
  ALTER TABLE "departments" DROP COLUMN "page_content_colours_yellow";
  ALTER TABLE "departments" DROP COLUMN "page_content_colours_maroon";
  ALTER TABLE "departments" DROP COLUMN "page_content_colours_background";
  ALTER TABLE "departments" DROP COLUMN "page_content_colours_card";
  ALTER TABLE "_departments_v" DROP COLUMN "version_page_content_colours_green";
  ALTER TABLE "_departments_v" DROP COLUMN "version_page_content_colours_yellow";
  ALTER TABLE "_departments_v" DROP COLUMN "version_page_content_colours_maroon";
  ALTER TABLE "_departments_v" DROP COLUMN "version_page_content_colours_background";
  ALTER TABLE "_departments_v" DROP COLUMN "version_page_content_colours_card";
  ALTER TABLE "programmes" DROP COLUMN "page_content_colours_green";
  ALTER TABLE "programmes" DROP COLUMN "page_content_colours_yellow";
  ALTER TABLE "programmes" DROP COLUMN "page_content_colours_maroon";
  ALTER TABLE "programmes" DROP COLUMN "page_content_colours_background";
  ALTER TABLE "programmes" DROP COLUMN "page_content_colours_card";
  ALTER TABLE "_programmes_v" DROP COLUMN "version_page_content_colours_green";
  ALTER TABLE "_programmes_v" DROP COLUMN "version_page_content_colours_yellow";
  ALTER TABLE "_programmes_v" DROP COLUMN "version_page_content_colours_maroon";
  ALTER TABLE "_programmes_v" DROP COLUMN "version_page_content_colours_background";
  ALTER TABLE "_programmes_v" DROP COLUMN "version_page_content_colours_card";
  ALTER TABLE "offices" DROP COLUMN "page_content_colours_green";
  ALTER TABLE "offices" DROP COLUMN "page_content_colours_yellow";
  ALTER TABLE "offices" DROP COLUMN "page_content_colours_maroon";
  ALTER TABLE "offices" DROP COLUMN "page_content_colours_background";
  ALTER TABLE "offices" DROP COLUMN "page_content_colours_card";
  ALTER TABLE "_offices_v" DROP COLUMN "version_page_content_colours_green";
  ALTER TABLE "_offices_v" DROP COLUMN "version_page_content_colours_yellow";
  ALTER TABLE "_offices_v" DROP COLUMN "version_page_content_colours_maroon";
  ALTER TABLE "_offices_v" DROP COLUMN "version_page_content_colours_background";
  ALTER TABLE "_offices_v" DROP COLUMN "version_page_content_colours_card";`)
}
