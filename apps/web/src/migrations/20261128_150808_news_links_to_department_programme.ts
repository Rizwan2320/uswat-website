import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "posts" ADD COLUMN "programme_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN "version_programme_id" integer;
  ALTER TABLE "notices" ADD COLUMN "department_id" integer;
  ALTER TABLE "notices" ADD COLUMN "programme_id" integer;
  ALTER TABLE "_notices_v" ADD COLUMN "version_department_id" integer;
  ALTER TABLE "_notices_v" ADD COLUMN "version_programme_id" integer;
  ALTER TABLE "events" ADD COLUMN "department_id" integer;
  ALTER TABLE "events" ADD COLUMN "programme_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN "version_department_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN "version_programme_id" integer;
  ALTER TABLE "posts" ADD CONSTRAINT "posts_programme_id_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_programme_id_programmes_id_fk" FOREIGN KEY ("version_programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notices" ADD CONSTRAINT "notices_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notices" ADD CONSTRAINT "notices_programme_id_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_notices_v" ADD CONSTRAINT "_notices_v_version_department_id_departments_id_fk" FOREIGN KEY ("version_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_notices_v" ADD CONSTRAINT "_notices_v_version_programme_id_programmes_id_fk" FOREIGN KEY ("version_programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "events" ADD CONSTRAINT "events_programme_id_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_department_id_departments_id_fk" FOREIGN KEY ("version_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_programme_id_programmes_id_fk" FOREIGN KEY ("version_programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "posts_programme_idx" ON "posts" USING btree ("programme_id");
  CREATE INDEX "_posts_v_version_version_programme_idx" ON "_posts_v" USING btree ("version_programme_id");
  CREATE INDEX "notices_department_idx" ON "notices" USING btree ("department_id");
  CREATE INDEX "notices_programme_idx" ON "notices" USING btree ("programme_id");
  CREATE INDEX "_notices_v_version_version_department_idx" ON "_notices_v" USING btree ("version_department_id");
  CREATE INDEX "_notices_v_version_version_programme_idx" ON "_notices_v" USING btree ("version_programme_id");
  CREATE INDEX "events_department_idx" ON "events" USING btree ("department_id");
  CREATE INDEX "events_programme_idx" ON "events" USING btree ("programme_id");
  CREATE INDEX "_events_v_version_version_department_idx" ON "_events_v" USING btree ("version_department_id");
  CREATE INDEX "_events_v_version_version_programme_idx" ON "_events_v" USING btree ("version_programme_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "posts" DROP CONSTRAINT "posts_programme_id_programmes_id_fk";
  
  ALTER TABLE "_posts_v" DROP CONSTRAINT "_posts_v_version_programme_id_programmes_id_fk";
  
  ALTER TABLE "notices" DROP CONSTRAINT "notices_department_id_departments_id_fk";
  
  ALTER TABLE "notices" DROP CONSTRAINT "notices_programme_id_programmes_id_fk";
  
  ALTER TABLE "_notices_v" DROP CONSTRAINT "_notices_v_version_department_id_departments_id_fk";
  
  ALTER TABLE "_notices_v" DROP CONSTRAINT "_notices_v_version_programme_id_programmes_id_fk";
  
  ALTER TABLE "events" DROP CONSTRAINT "events_department_id_departments_id_fk";
  
  ALTER TABLE "events" DROP CONSTRAINT "events_programme_id_programmes_id_fk";
  
  ALTER TABLE "_events_v" DROP CONSTRAINT "_events_v_version_department_id_departments_id_fk";
  
  ALTER TABLE "_events_v" DROP CONSTRAINT "_events_v_version_programme_id_programmes_id_fk";
  
  DROP INDEX "posts_programme_idx";
  DROP INDEX "_posts_v_version_version_programme_idx";
  DROP INDEX "notices_department_idx";
  DROP INDEX "notices_programme_idx";
  DROP INDEX "_notices_v_version_version_department_idx";
  DROP INDEX "_notices_v_version_version_programme_idx";
  DROP INDEX "events_department_idx";
  DROP INDEX "events_programme_idx";
  DROP INDEX "_events_v_version_version_department_idx";
  DROP INDEX "_events_v_version_version_programme_idx";
  ALTER TABLE "posts" DROP COLUMN "programme_id";
  ALTER TABLE "_posts_v" DROP COLUMN "version_programme_id";
  ALTER TABLE "notices" DROP COLUMN "department_id";
  ALTER TABLE "notices" DROP COLUMN "programme_id";
  ALTER TABLE "_notices_v" DROP COLUMN "version_department_id";
  ALTER TABLE "_notices_v" DROP COLUMN "version_programme_id";
  ALTER TABLE "events" DROP COLUMN "department_id";
  ALTER TABLE "events" DROP COLUMN "programme_id";
  ALTER TABLE "_events_v" DROP COLUMN "version_department_id";
  ALTER TABLE "_events_v" DROP COLUMN "version_programme_id";`)
}
