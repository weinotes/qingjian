CREATE TABLE "update_job" (
	"id" text PRIMARY KEY NOT NULL,
	"requested_by" text,
	"target_version" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"log" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	CONSTRAINT "update_job_status_check" CHECK ("update_job"."status" in ('pending','running','succeeded','failed','cancelled'))
);
--> statement-breakpoint
ALTER TABLE "update_job" ADD CONSTRAINT "update_job_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "update_job_status_created_idx" ON "update_job" USING btree ("status","created_at");