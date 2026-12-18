CREATE TABLE "call_for_papers" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text,
	"content" text DEFAULT '' NOT NULL,
	"opens_at" timestamp with time zone,
	"closes_at" timestamp with time zone,
	"status" text DEFAULT 'draft' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "call_for_papers_slug_unique" UNIQUE("slug"),
	CONSTRAINT "call_for_papers_status_check" CHECK ("call_for_papers"."status" in ('draft','open','closed'))
);
--> statement-breakpoint
CREATE TABLE "paper_review" (
	"id" text PRIMARY KEY NOT NULL,
	"submission_id" text NOT NULL,
	"reviewer_id" text,
	"recommendation" text NOT NULL,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "paper_review_recommendation_check" CHECK ("paper_review"."recommendation" in ('accept','revise','reject'))
);
--> statement-breakpoint
CREATE TABLE "paper_submission" (
	"id" text PRIMARY KEY NOT NULL,
	"call_id" text NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"attachment_media_id" text,
	"status" text DEFAULT 'submitted' NOT NULL,
	"review_note" text,
	"reviewer_id" text,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "paper_submission_status_check" CHECK ("paper_submission"."status" in ('submitted','revision','accepted','rejected'))
);
--> statement-breakpoint
ALTER TABLE "call_for_papers" ADD CONSTRAINT "call_for_papers_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_review" ADD CONSTRAINT "paper_review_submission_id_paper_submission_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."paper_submission"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_review" ADD CONSTRAINT "paper_review_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_submission" ADD CONSTRAINT "paper_submission_call_id_call_for_papers_id_fk" FOREIGN KEY ("call_id") REFERENCES "public"."call_for_papers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_submission" ADD CONSTRAINT "paper_submission_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_submission" ADD CONSTRAINT "paper_submission_attachment_media_id_media_id_fk" FOREIGN KEY ("attachment_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "paper_submission" ADD CONSTRAINT "paper_submission_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "call_for_papers_status_idx" ON "call_for_papers" USING btree ("status");--> statement-breakpoint
CREATE INDEX "paper_review_submission_idx" ON "paper_review" USING btree ("submission_id");--> statement-breakpoint
CREATE UNIQUE INDEX "paper_submission_call_user_uq" ON "paper_submission" USING btree ("call_id","user_id");--> statement-breakpoint
CREATE INDEX "paper_submission_call_idx" ON "paper_submission" USING btree ("call_id");