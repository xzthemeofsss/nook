ALTER TABLE "task" ADD COLUMN "completed_at" timestamp;--> statement-breakpoint
UPDATE "task" t
SET "completed_at" = COALESCE(
  (
    SELECT MAX(a."created_at")
    FROM "activity" a
    WHERE a."task_id" = t."id" AND a."type" = 'status_changed'
  ),
  t."updated_at"
)
WHERE t."completed_at" IS NULL
  AND (
    t."completed_before_archive" = true
    OR EXISTS (
      SELECT 1 FROM "column" c
      WHERE c."id" = t."column_id" AND c."is_final" = true
    )
    OR (t."column_id" IS NULL AND t."status" IN ('done', 'canceled'))
  );
