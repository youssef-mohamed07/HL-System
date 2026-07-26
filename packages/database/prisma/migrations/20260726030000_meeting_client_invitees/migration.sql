-- Allow client contacts as meeting invitees alongside internal users
ALTER TABLE "crm_meeting_attendees" ALTER COLUMN "user_id" DROP NOT NULL;
ALTER TABLE "crm_meeting_attendees" ADD COLUMN IF NOT EXISTS "contact_id" UUID;

ALTER TABLE "crm_meeting_attendees"
  ADD CONSTRAINT "crm_meeting_attendees_contact_id_fkey"
  FOREIGN KEY ("contact_id") REFERENCES "crm_contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX IF NOT EXISTS "crm_meeting_attendees_meeting_id_contact_id_key"
  ON "crm_meeting_attendees"("meeting_id", "contact_id");

CREATE INDEX IF NOT EXISTS "crm_meeting_attendees_tenant_id_contact_id_idx"
  ON "crm_meeting_attendees"("tenant_id", "contact_id");
