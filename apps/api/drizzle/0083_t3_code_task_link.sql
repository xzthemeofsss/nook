CREATE TABLE "t3_code_task_link" (
	"id" text PRIMARY KEY NOT NULL,
	"task_id" text NOT NULL,
	"project_id" text NOT NULL,
	"integration_id" text,
	"t3_project_id" text,
	"environment_id" text,
	"t3_thread_id" text NOT NULL,
	"t3_thread_title" text,
	"t3_thread_url" text NOT NULL,
	"t3_status" text DEFAULT 'idle' NOT NULL,
	"status_summary" text,
	"latest_run_id" text,
	"nook_agent_id" text,
	"nook_agent_name" text,
	"provider_instance_id" text,
	"model" text,
	"runtime_mode" text,
	"interaction_mode" text,
	"last_synced_at" timestamp,
	"last_mapped_column_slug" text,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "t3_code_task_link_task_thread_unique" UNIQUE("task_id","t3_thread_id")
);
--> statement-breakpoint
ALTER TABLE "t3_code_task_link" ADD CONSTRAINT "t3_code_task_link_task_id_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."task"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "t3_code_task_link" ADD CONSTRAINT "t3_code_task_link_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "t3_code_task_link" ADD CONSTRAINT "t3_code_task_link_integration_id_integration_id_fk" FOREIGN KEY ("integration_id") REFERENCES "public"."integration"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "t3_code_task_link_task_id_idx" ON "t3_code_task_link" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "t3_code_task_link_project_id_idx" ON "t3_code_task_link" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "t3_code_task_link_thread_id_idx" ON "t3_code_task_link" USING btree ("t3_thread_id");