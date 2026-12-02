import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "notices" ADD COLUMN "pin_to_top" boolean DEFAULT false;
  ALTER TABLE "notices" ADD COLUMN "pin_until" timestamp(3) with time zone;
  ALTER TABLE "_notices_v" ADD COLUMN "version_pin_to_top" boolean DEFAULT false;
  ALTER TABLE "_notices_v" ADD COLUMN "version_pin_until" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "notices" DROP COLUMN "pin_to_top";
  ALTER TABLE "notices" DROP COLUMN "pin_until";
  ALTER TABLE "_notices_v" DROP COLUMN "version_pin_to_top";
  ALTER TABLE "_notices_v" DROP COLUMN "version_pin_until";`)
}
