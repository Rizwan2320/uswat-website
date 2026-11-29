set local search_path to identity;

-- FP-23: who issued an invitation and how it reached the person. Neither column holds the link or the message.
-- "delivery": 'shown' = the Registrar was shown the link once and passed it on; 'sent' = a mailer sent it. Null for older rows.
alter table "invitation" add column if not exists "invitedBy" text references "user" ("id") on delete set null;
alter table "invitation" add column if not exists "delivery" text check ("delivery" is null or "delivery" in ('shown', 'sent'));
