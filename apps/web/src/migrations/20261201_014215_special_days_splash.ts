import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "special_days" ADD COLUMN "splash_image_id" integer;
  ALTER TABLE "special_days" ADD COLUMN "splash_seconds" numeric DEFAULT 5;
  ALTER TABLE "special_days" ADD COLUMN "greeting_only" boolean DEFAULT false;
  ALTER TABLE "_special_days_v" ADD COLUMN "version_splash_image_id" integer;
  ALTER TABLE "_special_days_v" ADD COLUMN "version_splash_seconds" numeric DEFAULT 5;
  ALTER TABLE "_special_days_v" ADD COLUMN "version_greeting_only" boolean DEFAULT false;
  ALTER TABLE "special_days" ADD CONSTRAINT "special_days_splash_image_id_media_id_fk" FOREIGN KEY ("splash_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_special_days_v" ADD CONSTRAINT "_special_days_v_version_splash_image_id_media_id_fk" FOREIGN KEY ("version_splash_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "special_days_splash_image_idx" ON "special_days" USING btree ("splash_image_id");
  CREATE INDEX "_special_days_v_version_version_splash_image_idx" ON "_special_days_v" USING btree ("version_splash_image_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "special_days" DROP CONSTRAINT "special_days_splash_image_id_media_id_fk";
  
  ALTER TABLE "_special_days_v" DROP CONSTRAINT "_special_days_v_version_splash_image_id_media_id_fk";
  
  DROP INDEX "special_days_splash_image_idx";
  DROP INDEX "_special_days_v_version_version_splash_image_idx";
  ALTER TABLE "special_days" DROP COLUMN "splash_image_id";
  ALTER TABLE "special_days" DROP COLUMN "splash_seconds";
  ALTER TABLE "special_days" DROP COLUMN "greeting_only";
  ALTER TABLE "_special_days_v" DROP COLUMN "version_splash_image_id";
  ALTER TABLE "_special_days_v" DROP COLUMN "version_splash_seconds";
  ALTER TABLE "_special_days_v" DROP COLUMN "version_greeting_only";`)
}
