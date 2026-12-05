import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_office_services_icon" AS ENUM('code', 'layers', 'network', 'chart', 'brain', 'flask', 'book', 'briefcase', 'users', 'trophy', 'spark', 'shield', 'cloud', 'phone', 'search', 'rocket', 'globe', 'cap', 'gear', 'database');
  CREATE TYPE "public"."enum__office_services_v_icon" AS ENUM('code', 'layers', 'network', 'chart', 'brain', 'flask', 'book', 'briefcase', 'users', 'trophy', 'spark', 'shield', 'cloud', 'phone', 'search', 'rocket', 'globe', 'cap', 'gear', 'database');
  CREATE TABLE "offices_page_content_about" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "offices_page_content_about_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "offices_page_content_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  
  CREATE TABLE "offices_page_content_stats_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "office_services" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"icon" "enum_office_services_icon"
  );
  
  CREATE TABLE "office_services_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "offices_page_content_statements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "offices_page_content_statements_locales" (
  	"title" varchar,
  	"body" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "office_list_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "office_list_items_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "office_lists" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"href" varchar
  );
  
  CREATE TABLE "office_lists_locales" (
  	"title" varchar,
  	"note" varchar,
  	"short" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "offices_page_content_milestones" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"date" varchar
  );
  
  CREATE TABLE "offices_page_content_milestones_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "offices_page_content_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"href" varchar
  );
  
  CREATE TABLE "offices_page_content_links_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "offices_page_content_people" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "offices_page_content_people_locales" (
  	"name" varchar,
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "_offices_v_version_page_content_about" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_offices_v_version_page_content_about_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_offices_v_version_page_content_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_offices_v_version_page_content_stats_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_office_services_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"icon" "enum__office_services_v_icon",
  	"_uuid" varchar
  );
  
  CREATE TABLE "_office_services_v_locales" (
  	"title" varchar,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_offices_v_version_page_content_statements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_offices_v_version_page_content_statements_locales" (
  	"title" varchar,
  	"body" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_office_list_items_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_office_list_items_v_locales" (
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_office_lists_v" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_office_lists_v_locales" (
  	"title" varchar,
  	"note" varchar,
  	"short" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_offices_v_version_page_content_milestones" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"date" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_offices_v_version_page_content_milestones_locales" (
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_offices_v_version_page_content_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"href" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_offices_v_version_page_content_links_locales" (
  	"label" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "_offices_v_version_page_content_people" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_offices_v_version_page_content_people_locales" (
  	"name" varchar,
  	"title" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "offices_locales" ADD COLUMN "page_content_lead" varchar;
  ALTER TABLE "offices_locales" ADD COLUMN "page_content_services_title" varchar;
  ALTER TABLE "offices_locales" ADD COLUMN "page_content_milestones_title" varchar;
  ALTER TABLE "offices_locales" ADD COLUMN "page_content_address" varchar;
  ALTER TABLE "_offices_v_locales" ADD COLUMN "version_page_content_lead" varchar;
  ALTER TABLE "_offices_v_locales" ADD COLUMN "version_page_content_services_title" varchar;
  ALTER TABLE "_offices_v_locales" ADD COLUMN "version_page_content_milestones_title" varchar;
  ALTER TABLE "_offices_v_locales" ADD COLUMN "version_page_content_address" varchar;
  ALTER TABLE "offices_page_content_about" ADD CONSTRAINT "offices_page_content_about_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_about_locales" ADD CONSTRAINT "offices_page_content_about_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices_page_content_about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_stats" ADD CONSTRAINT "offices_page_content_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_stats_locales" ADD CONSTRAINT "offices_page_content_stats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices_page_content_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "office_services" ADD CONSTRAINT "office_services_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "office_services_locales" ADD CONSTRAINT "office_services_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."office_services"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_statements" ADD CONSTRAINT "offices_page_content_statements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_statements_locales" ADD CONSTRAINT "offices_page_content_statements_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices_page_content_statements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "office_list_items" ADD CONSTRAINT "office_list_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."office_lists"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "office_list_items_locales" ADD CONSTRAINT "office_list_items_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."office_list_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "office_lists" ADD CONSTRAINT "office_lists_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "office_lists_locales" ADD CONSTRAINT "office_lists_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."office_lists"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_milestones" ADD CONSTRAINT "offices_page_content_milestones_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_milestones_locales" ADD CONSTRAINT "offices_page_content_milestones_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices_page_content_milestones"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_links" ADD CONSTRAINT "offices_page_content_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_links_locales" ADD CONSTRAINT "offices_page_content_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices_page_content_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_people" ADD CONSTRAINT "offices_page_content_people_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "offices_page_content_people_locales" ADD CONSTRAINT "offices_page_content_people_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."offices_page_content_people"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_about" ADD CONSTRAINT "_offices_v_version_page_content_about_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_about_locales" ADD CONSTRAINT "_offices_v_version_page_content_about_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v_version_page_content_about"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_stats" ADD CONSTRAINT "_offices_v_version_page_content_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_stats_locales" ADD CONSTRAINT "_offices_v_version_page_content_stats_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v_version_page_content_stats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_office_services_v" ADD CONSTRAINT "_office_services_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_office_services_v_locales" ADD CONSTRAINT "_office_services_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_office_services_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_statements" ADD CONSTRAINT "_offices_v_version_page_content_statements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_statements_locales" ADD CONSTRAINT "_offices_v_version_page_content_statements_locales_parent_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v_version_page_content_statements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_office_list_items_v" ADD CONSTRAINT "_office_list_items_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_office_lists_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_office_list_items_v_locales" ADD CONSTRAINT "_office_list_items_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_office_list_items_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_office_lists_v" ADD CONSTRAINT "_office_lists_v_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_office_lists_v_locales" ADD CONSTRAINT "_office_lists_v_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_office_lists_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_milestones" ADD CONSTRAINT "_offices_v_version_page_content_milestones_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_milestones_locales" ADD CONSTRAINT "_offices_v_version_page_content_milestones_locales_parent_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v_version_page_content_milestones"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_links" ADD CONSTRAINT "_offices_v_version_page_content_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_links_locales" ADD CONSTRAINT "_offices_v_version_page_content_links_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v_version_page_content_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_people" ADD CONSTRAINT "_offices_v_version_page_content_people_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_offices_v_version_page_content_people_locales" ADD CONSTRAINT "_offices_v_version_page_content_people_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_offices_v_version_page_content_people"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "offices_page_content_about_order_idx" ON "offices_page_content_about" USING btree ("_order");
  CREATE INDEX "offices_page_content_about_parent_id_idx" ON "offices_page_content_about" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "offices_page_content_about_locales_locale_parent_id_unique" ON "offices_page_content_about_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "offices_page_content_about_locales_parent_id_idx" ON "offices_page_content_about_locales" USING btree ("_parent_id");
  CREATE INDEX "offices_page_content_stats_order_idx" ON "offices_page_content_stats" USING btree ("_order");
  CREATE INDEX "offices_page_content_stats_parent_id_idx" ON "offices_page_content_stats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "offices_page_content_stats_locales_locale_parent_id_unique" ON "offices_page_content_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "offices_page_content_stats_locales_parent_id_idx" ON "offices_page_content_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "office_services_order_idx" ON "office_services" USING btree ("_order");
  CREATE INDEX "office_services_parent_id_idx" ON "office_services" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "office_services_locales_locale_parent_id_unique" ON "office_services_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "office_services_locales_parent_id_idx" ON "office_services_locales" USING btree ("_parent_id");
  CREATE INDEX "offices_page_content_statements_order_idx" ON "offices_page_content_statements" USING btree ("_order");
  CREATE INDEX "offices_page_content_statements_parent_id_idx" ON "offices_page_content_statements" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "offices_page_content_statements_locales_locale_parent_id_uni" ON "offices_page_content_statements_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "offices_page_content_statements_locales_parent_id_idx" ON "offices_page_content_statements_locales" USING btree ("_parent_id");
  CREATE INDEX "office_list_items_order_idx" ON "office_list_items" USING btree ("_order");
  CREATE INDEX "office_list_items_parent_id_idx" ON "office_list_items" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "office_list_items_locales_locale_parent_id_unique" ON "office_list_items_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "office_list_items_locales_parent_id_idx" ON "office_list_items_locales" USING btree ("_parent_id");
  CREATE INDEX "office_lists_order_idx" ON "office_lists" USING btree ("_order");
  CREATE INDEX "office_lists_parent_id_idx" ON "office_lists" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "office_lists_locales_locale_parent_id_unique" ON "office_lists_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "office_lists_locales_parent_id_idx" ON "office_lists_locales" USING btree ("_parent_id");
  CREATE INDEX "offices_page_content_milestones_order_idx" ON "offices_page_content_milestones" USING btree ("_order");
  CREATE INDEX "offices_page_content_milestones_parent_id_idx" ON "offices_page_content_milestones" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "offices_page_content_milestones_locales_locale_parent_id_uni" ON "offices_page_content_milestones_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "offices_page_content_milestones_locales_parent_id_idx" ON "offices_page_content_milestones_locales" USING btree ("_parent_id");
  CREATE INDEX "offices_page_content_links_order_idx" ON "offices_page_content_links" USING btree ("_order");
  CREATE INDEX "offices_page_content_links_parent_id_idx" ON "offices_page_content_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "offices_page_content_links_locales_locale_parent_id_unique" ON "offices_page_content_links_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "offices_page_content_links_locales_parent_id_idx" ON "offices_page_content_links_locales" USING btree ("_parent_id");
  CREATE INDEX "offices_page_content_people_order_idx" ON "offices_page_content_people" USING btree ("_order");
  CREATE INDEX "offices_page_content_people_parent_id_idx" ON "offices_page_content_people" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "offices_page_content_people_locales_locale_parent_id_unique" ON "offices_page_content_people_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "offices_page_content_people_locales_parent_id_idx" ON "offices_page_content_people_locales" USING btree ("_parent_id");
  CREATE INDEX "_offices_v_version_page_content_about_order_idx" ON "_offices_v_version_page_content_about" USING btree ("_order");
  CREATE INDEX "_offices_v_version_page_content_about_parent_id_idx" ON "_offices_v_version_page_content_about" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_offices_v_version_page_content_about_locales_locale_parent_" ON "_offices_v_version_page_content_about_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_offices_v_version_page_content_about_locales_parent_id_idx" ON "_offices_v_version_page_content_about_locales" USING btree ("_parent_id");
  CREATE INDEX "_offices_v_version_page_content_stats_order_idx" ON "_offices_v_version_page_content_stats" USING btree ("_order");
  CREATE INDEX "_offices_v_version_page_content_stats_parent_id_idx" ON "_offices_v_version_page_content_stats" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_offices_v_version_page_content_stats_locales_locale_parent_" ON "_offices_v_version_page_content_stats_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_offices_v_version_page_content_stats_locales_parent_id_idx" ON "_offices_v_version_page_content_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "_office_services_v_order_idx" ON "_office_services_v" USING btree ("_order");
  CREATE INDEX "_office_services_v_parent_id_idx" ON "_office_services_v" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_office_services_v_locales_locale_parent_id_unique" ON "_office_services_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_office_services_v_locales_parent_id_idx" ON "_office_services_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_offices_v_version_page_content_statements_order_idx" ON "_offices_v_version_page_content_statements" USING btree ("_order");
  CREATE INDEX "_offices_v_version_page_content_statements_parent_id_idx" ON "_offices_v_version_page_content_statements" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_offices_v_version_page_content_statements_locales_locale_pa" ON "_offices_v_version_page_content_statements_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_offices_v_version_page_content_statements_locales_paren_idx" ON "_offices_v_version_page_content_statements_locales" USING btree ("_parent_id");
  CREATE INDEX "_office_list_items_v_order_idx" ON "_office_list_items_v" USING btree ("_order");
  CREATE INDEX "_office_list_items_v_parent_id_idx" ON "_office_list_items_v" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_office_list_items_v_locales_locale_parent_id_unique" ON "_office_list_items_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_office_list_items_v_locales_parent_id_idx" ON "_office_list_items_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_office_lists_v_order_idx" ON "_office_lists_v" USING btree ("_order");
  CREATE INDEX "_office_lists_v_parent_id_idx" ON "_office_lists_v" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_office_lists_v_locales_locale_parent_id_unique" ON "_office_lists_v_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_office_lists_v_locales_parent_id_idx" ON "_office_lists_v_locales" USING btree ("_parent_id");
  CREATE INDEX "_offices_v_version_page_content_milestones_order_idx" ON "_offices_v_version_page_content_milestones" USING btree ("_order");
  CREATE INDEX "_offices_v_version_page_content_milestones_parent_id_idx" ON "_offices_v_version_page_content_milestones" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_offices_v_version_page_content_milestones_locales_locale_pa" ON "_offices_v_version_page_content_milestones_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_offices_v_version_page_content_milestones_locales_paren_idx" ON "_offices_v_version_page_content_milestones_locales" USING btree ("_parent_id");
  CREATE INDEX "_offices_v_version_page_content_links_order_idx" ON "_offices_v_version_page_content_links" USING btree ("_order");
  CREATE INDEX "_offices_v_version_page_content_links_parent_id_idx" ON "_offices_v_version_page_content_links" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_offices_v_version_page_content_links_locales_locale_parent_" ON "_offices_v_version_page_content_links_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_offices_v_version_page_content_links_locales_parent_id_idx" ON "_offices_v_version_page_content_links_locales" USING btree ("_parent_id");
  CREATE INDEX "_offices_v_version_page_content_people_order_idx" ON "_offices_v_version_page_content_people" USING btree ("_order");
  CREATE INDEX "_offices_v_version_page_content_people_parent_id_idx" ON "_offices_v_version_page_content_people" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "_offices_v_version_page_content_people_locales_locale_parent" ON "_offices_v_version_page_content_people_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "_offices_v_version_page_content_people_locales_parent_id_idx" ON "_offices_v_version_page_content_people_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "offices_page_content_about" CASCADE;
  DROP TABLE "offices_page_content_about_locales" CASCADE;
  DROP TABLE "offices_page_content_stats" CASCADE;
  DROP TABLE "offices_page_content_stats_locales" CASCADE;
  DROP TABLE "office_services" CASCADE;
  DROP TABLE "office_services_locales" CASCADE;
  DROP TABLE "offices_page_content_statements" CASCADE;
  DROP TABLE "offices_page_content_statements_locales" CASCADE;
  DROP TABLE "office_list_items" CASCADE;
  DROP TABLE "office_list_items_locales" CASCADE;
  DROP TABLE "office_lists" CASCADE;
  DROP TABLE "office_lists_locales" CASCADE;
  DROP TABLE "offices_page_content_milestones" CASCADE;
  DROP TABLE "offices_page_content_milestones_locales" CASCADE;
  DROP TABLE "offices_page_content_links" CASCADE;
  DROP TABLE "offices_page_content_links_locales" CASCADE;
  DROP TABLE "offices_page_content_people" CASCADE;
  DROP TABLE "offices_page_content_people_locales" CASCADE;
  DROP TABLE "_offices_v_version_page_content_about" CASCADE;
  DROP TABLE "_offices_v_version_page_content_about_locales" CASCADE;
  DROP TABLE "_offices_v_version_page_content_stats" CASCADE;
  DROP TABLE "_offices_v_version_page_content_stats_locales" CASCADE;
  DROP TABLE "_office_services_v" CASCADE;
  DROP TABLE "_office_services_v_locales" CASCADE;
  DROP TABLE "_offices_v_version_page_content_statements" CASCADE;
  DROP TABLE "_offices_v_version_page_content_statements_locales" CASCADE;
  DROP TABLE "_office_list_items_v" CASCADE;
  DROP TABLE "_office_list_items_v_locales" CASCADE;
  DROP TABLE "_office_lists_v" CASCADE;
  DROP TABLE "_office_lists_v_locales" CASCADE;
  DROP TABLE "_offices_v_version_page_content_milestones" CASCADE;
  DROP TABLE "_offices_v_version_page_content_milestones_locales" CASCADE;
  DROP TABLE "_offices_v_version_page_content_links" CASCADE;
  DROP TABLE "_offices_v_version_page_content_links_locales" CASCADE;
  DROP TABLE "_offices_v_version_page_content_people" CASCADE;
  DROP TABLE "_offices_v_version_page_content_people_locales" CASCADE;
  ALTER TABLE "offices_locales" DROP COLUMN "page_content_lead";
  ALTER TABLE "offices_locales" DROP COLUMN "page_content_services_title";
  ALTER TABLE "offices_locales" DROP COLUMN "page_content_milestones_title";
  ALTER TABLE "offices_locales" DROP COLUMN "page_content_address";
  ALTER TABLE "_offices_v_locales" DROP COLUMN "version_page_content_lead";
  ALTER TABLE "_offices_v_locales" DROP COLUMN "version_page_content_services_title";
  ALTER TABLE "_offices_v_locales" DROP COLUMN "version_page_content_milestones_title";
  ALTER TABLE "_offices_v_locales" DROP COLUMN "version_page_content_address";
  DROP TYPE "public"."enum_office_services_icon";
  DROP TYPE "public"."enum__office_services_v_icon";`)
}
