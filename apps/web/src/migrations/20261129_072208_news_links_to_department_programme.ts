import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/*
 * Written to be safe to run twice. An earlier copy of this change, under another name, was applied to the shared
 * previews database before this one was regenerated on top of main's later migrations; without the guards the
 * preview build fails with "column already exists". Same result on a database that never had the earlier copy.
 */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "programme_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_programme_id" integer;
  ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "department_id" integer;
  ALTER TABLE "notices" ADD COLUMN IF NOT EXISTS "programme_id" integer;
  ALTER TABLE "_notices_v" ADD COLUMN IF NOT EXISTS "version_department_id" integer;
  ALTER TABLE "_notices_v" ADD COLUMN IF NOT EXISTS "version_programme_id" integer;
  ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "department_id" integer;
  ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "programme_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN IF NOT EXISTS "version_department_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN IF NOT EXISTS "version_programme_id" integer;
DO $$ BEGIN ALTER TABLE "posts" ADD CONSTRAINT "posts_programme_id_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_programme_id_programmes_id_fk" FOREIGN KEY ("version_programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "notices" ADD CONSTRAINT "notices_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "notices" ADD CONSTRAINT "notices_programme_id_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "_notices_v" ADD CONSTRAINT "_notices_v_version_department_id_departments_id_fk" FOREIGN KEY ("version_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "_notices_v" ADD CONSTRAINT "_notices_v_version_programme_id_programmes_id_fk" FOREIGN KEY ("version_programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "events" ADD CONSTRAINT "events_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "events" ADD CONSTRAINT "events_programme_id_programmes_id_fk" FOREIGN KEY ("programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_department_id_departments_id_fk" FOREIGN KEY ("version_department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_programme_id_programmes_id_fk" FOREIGN KEY ("version_programme_id") REFERENCES "public"."programmes"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE INDEX IF NOT EXISTS "posts_programme_idx" ON "posts" USING btree ("programme_id");
  CREATE INDEX IF NOT EXISTS "_posts_v_version_version_programme_idx" ON "_posts_v" USING btree ("version_programme_id");
  CREATE INDEX IF NOT EXISTS "notices_department_idx" ON "notices" USING btree ("department_id");
  CREATE INDEX IF NOT EXISTS "notices_programme_idx" ON "notices" USING btree ("programme_id");
  CREATE INDEX IF NOT EXISTS "_notices_v_version_version_department_idx" ON "_notices_v" USING btree ("version_department_id");
  CREATE INDEX IF NOT EXISTS "_notices_v_version_version_programme_idx" ON "_notices_v" USING btree ("version_programme_id");
  CREATE INDEX IF NOT EXISTS "events_department_idx" ON "events" USING btree ("department_id");
  CREATE INDEX IF NOT EXISTS "events_programme_idx" ON "events" USING btree ("programme_id");
  CREATE INDEX IF NOT EXISTS "_events_v_version_version_department_idx" ON "_events_v" USING btree ("version_department_id");
  CREATE INDEX IF NOT EXISTS "_events_v_version_version_programme_idx" ON "_events_v" USING btree ("version_programme_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "posts_programme_id_programmes_id_fk";
  
  ALTER TABLE "_posts_v" DROP CONSTRAINT IF EXISTS "_posts_v_version_programme_id_programmes_id_fk";
  
  ALTER TABLE "notices" DROP CONSTRAINT IF EXISTS "notices_department_id_departments_id_fk";
  
  ALTER TABLE "notices" DROP CONSTRAINT IF EXISTS "notices_programme_id_programmes_id_fk";
  
  ALTER TABLE "_notices_v" DROP CONSTRAINT IF EXISTS "_notices_v_version_department_id_departments_id_fk";
  
  ALTER TABLE "_notices_v" DROP CONSTRAINT IF EXISTS "_notices_v_version_programme_id_programmes_id_fk";
  
  ALTER TABLE "events" DROP CONSTRAINT IF EXISTS "events_department_id_departments_id_fk";
  
  ALTER TABLE "events" DROP CONSTRAINT IF EXISTS "events_programme_id_programmes_id_fk";
  
  ALTER TABLE "_events_v" DROP CONSTRAINT IF EXISTS "_events_v_version_department_id_departments_id_fk";
  
  ALTER TABLE "_events_v" DROP CONSTRAINT IF EXISTS "_events_v_version_programme_id_programmes_id_fk";
  
  DROP INDEX IF EXISTS "posts_programme_idx";
  DROP INDEX IF EXISTS "_posts_v_version_version_programme_idx";
  DROP INDEX IF EXISTS "notices_department_idx";
  DROP INDEX IF EXISTS "notices_programme_idx";
  DROP INDEX IF EXISTS "_notices_v_version_version_department_idx";
  DROP INDEX IF EXISTS "_notices_v_version_version_programme_idx";
  DROP INDEX IF EXISTS "events_department_idx";
  DROP INDEX IF EXISTS "events_programme_idx";
  DROP INDEX IF EXISTS "_events_v_version_version_department_idx";
  DROP INDEX IF EXISTS "_events_v_version_version_programme_idx";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "programme_id";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_programme_id";
  ALTER TABLE "notices" DROP COLUMN IF EXISTS "department_id";
  ALTER TABLE "notices" DROP COLUMN IF EXISTS "programme_id";
  ALTER TABLE "_notices_v" DROP COLUMN IF EXISTS "version_department_id";
  ALTER TABLE "_notices_v" DROP COLUMN IF EXISTS "version_programme_id";
  ALTER TABLE "events" DROP COLUMN IF EXISTS "department_id";
  ALTER TABLE "events" DROP COLUMN IF EXISTS "programme_id";
  ALTER TABLE "_events_v" DROP COLUMN IF EXISTS "version_department_id";
  ALTER TABLE "_events_v" DROP COLUMN IF EXISTS "version_programme_id";`)
}
