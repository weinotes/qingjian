CREATE TABLE "banner" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"image_media_id" text,
	"link_url" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "member_work" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"member_id" text,
	"author_name" text,
	"title" text NOT NULL,
	"work_type" text DEFAULT 'poetry' NOT NULL,
	"content" text DEFAULT '' NOT NULL,
	"cover_media_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"reviewer_id" text,
	"reviewed_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_work_type_check" CHECK ("member_work"."work_type" in ('poetry','calligraphy','painting','other')),
	CONSTRAINT "member_work_status_check" CHECK ("member_work"."status" in ('pending','published','rejected'))
);
--> statement-breakpoint
ALTER TABLE "banner" ADD CONSTRAINT "banner_image_media_id_media_id_fk" FOREIGN KEY ("image_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "banner" ADD CONSTRAINT "banner_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_work" ADD CONSTRAINT "member_work_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_work" ADD CONSTRAINT "member_work_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_work" ADD CONSTRAINT "member_work_cover_media_id_media_id_fk" FOREIGN KEY ("cover_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_work" ADD CONSTRAINT "member_work_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "banner_active_sort_idx" ON "banner" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "member_work_user_idx" ON "member_work" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "member_work_status_published_idx" ON "member_work" USING btree ("status","published_at");