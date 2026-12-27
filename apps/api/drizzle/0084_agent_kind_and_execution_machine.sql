ALTER TABLE "t3_code_task_link" ADD COLUMN "machine_name" text;--> statement-breakpoint
ALTER TABLE "task" ADD COLUMN "execution_machine" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "agent_kind" text;