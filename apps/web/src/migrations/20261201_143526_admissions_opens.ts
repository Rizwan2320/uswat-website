import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "home_content" ADD COLUMN "admissions_opens" timestamp(3) with time zone;
  ALTER TABLE "_home_content_v" ADD COLUMN "version_admissions_opens" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "home_content" DROP COLUMN "admissions_opens";
  ALTER TABLE "_home_content_v" DROP COLUMN "version_admissions_opens";`)
}
