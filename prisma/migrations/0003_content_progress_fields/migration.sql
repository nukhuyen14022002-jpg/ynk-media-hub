-- AlterTable
ALTER TABLE "contents"
  ADD COLUMN IF NOT EXISTS "currentStep" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "startDate" DATE,
  ADD COLUMN IF NOT EXISTS "dueDate" DATE,
  ADD COLUMN IF NOT EXISTS "publishedUrl" TEXT;

-- Backfill existing rows from producedOn / plannedPublishOn / stage
UPDATE "contents"
SET
  "startDate" = COALESCE("startDate", "producedOn"),
  "dueDate" = COALESCE("dueDate", "plannedPublishOn"),
  "currentStep" = CASE
    WHEN "stage" IN ('PUBLISHED', 'ANALYSIS') THEN 5
    WHEN "stage" IN ('EDITING', 'REVIEW', 'COMPLETED', 'SCHEDULED') THEN 4
    WHEN "stage" = 'PRODUCTION' THEN 3
    WHEN "stage" = 'SCRIPT' THEN 2
    ELSE 1
  END;
