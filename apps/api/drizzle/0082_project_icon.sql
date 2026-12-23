CREATE TABLE "project_icon" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "project_icon_project_id_unique" UNIQUE("project_id")
);
--> statement-breakpoint
ALTER TABLE "project_icon" ADD CONSTRAINT "project_icon_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "project_icon_projectId_idx" ON "project_icon" USING btree ("project_id");