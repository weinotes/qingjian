CREATE TABLE "member_attachment" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"application_id" text,
	"member_id" text,
	"media_id" text NOT NULL,
	"label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "member_attachment" ADD CONSTRAINT "member_attachment_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_attachment" ADD CONSTRAINT "member_attachment_application_id_membership_application_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."membership_application"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_attachment" ADD CONSTRAINT "member_attachment_member_id_member_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."member"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_attachment" ADD CONSTRAINT "member_attachment_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "member_attachment_user_idx" ON "member_attachment" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "member_attachment_application_idx" ON "member_attachment" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "member_attachment_member_idx" ON "member_attachment" USING btree ("member_id");