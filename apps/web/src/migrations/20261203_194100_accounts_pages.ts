import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users_rels" ADD COLUMN "departments_id" integer;
  ALTER TABLE "users_rels" ADD COLUMN "offices_id" integer;
  ALTER TABLE "users_rels" ADD COLUMN "pages_id" integer;
  ALTER TABLE "users_rels" ADD COLUMN "posts_id" integer;
  ALTER TABLE "users_rels" ADD COLUMN "notices_id" integer;
  ALTER TABLE "users_rels" ADD COLUMN "events_id" integer;
  ALTER TABLE "users_rels" ADD COLUMN "jobs_id" integer;
  ALTER TABLE "users_rels" ADD COLUMN "tenders_id" integer;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_departments_fk" FOREIGN KEY ("departments_id") REFERENCES "public"."departments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_offices_fk" FOREIGN KEY ("offices_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_notices_fk" FOREIGN KEY ("notices_id") REFERENCES "public"."notices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_events_fk" FOREIGN KEY ("events_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_jobs_fk" FOREIGN KEY ("jobs_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users_rels" ADD CONSTRAINT "users_rels_tenders_fk" FOREIGN KEY ("tenders_id") REFERENCES "public"."tenders"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_rels_departments_id_idx" ON "users_rels" USING btree ("departments_id");
  CREATE INDEX "users_rels_offices_id_idx" ON "users_rels" USING btree ("offices_id");
  CREATE INDEX "users_rels_pages_id_idx" ON "users_rels" USING btree ("pages_id");
  CREATE INDEX "users_rels_posts_id_idx" ON "users_rels" USING btree ("posts_id");
  CREATE INDEX "users_rels_notices_id_idx" ON "users_rels" USING btree ("notices_id");
  CREATE INDEX "users_rels_events_id_idx" ON "users_rels" USING btree ("events_id");
  CREATE INDEX "users_rels_jobs_id_idx" ON "users_rels" USING btree ("jobs_id");
  CREATE INDEX "users_rels_tenders_id_idx" ON "users_rels" USING btree ("tenders_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_departments_fk";
  
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_offices_fk";
  
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_pages_fk";
  
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_posts_fk";
  
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_notices_fk";
  
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_events_fk";
  
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_jobs_fk";
  
  ALTER TABLE "users_rels" DROP CONSTRAINT "users_rels_tenders_fk";
  
  DROP INDEX "users_rels_departments_id_idx";
  DROP INDEX "users_rels_offices_id_idx";
  DROP INDEX "users_rels_pages_id_idx";
  DROP INDEX "users_rels_posts_id_idx";
  DROP INDEX "users_rels_notices_id_idx";
  DROP INDEX "users_rels_events_id_idx";
  DROP INDEX "users_rels_jobs_id_idx";
  DROP INDEX "users_rels_tenders_id_idx";
  ALTER TABLE "users_rels" DROP COLUMN "departments_id";
  ALTER TABLE "users_rels" DROP COLUMN "offices_id";
  ALTER TABLE "users_rels" DROP COLUMN "pages_id";
  ALTER TABLE "users_rels" DROP COLUMN "posts_id";
  ALTER TABLE "users_rels" DROP COLUMN "notices_id";
  ALTER TABLE "users_rels" DROP COLUMN "events_id";
  ALTER TABLE "users_rels" DROP COLUMN "jobs_id";
  ALTER TABLE "users_rels" DROP COLUMN "tenders_id";`)
}
