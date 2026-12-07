ALTER TABLE "tour" ADD COLUMN IF NOT EXISTS "addons" jsonb DEFAULT '[]'::jsonb NOT NULL;
