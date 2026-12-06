import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "home_content" ADD COLUMN "colours_background" varchar;
  ALTER TABLE "_home_content_v" ADD COLUMN "version_colours_background" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "home_content" DROP COLUMN "colours_background";
  ALTER TABLE "_home_content_v" DROP COLUMN "version_colours_background";`)
}
