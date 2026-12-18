CREATE TABLE "election" (
	"id" text PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"opens_at" timestamp with time zone,
	"closes_at" timestamp with time zone,
	"max_choices" integer DEFAULT 1 NOT NULL,
	"results_published" boolean DEFAULT false NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "election_slug_unique" UNIQUE("slug"),
	CONSTRAINT "election_status_check" CHECK ("election"."status" in ('draft','voting','closed')),
	CONSTRAINT "election_max_choices_check" CHECK ("election"."max_choices" >= 1 and "election"."max_choices" <= 50)
);
--> statement-breakpoint
CREATE TABLE "election_candidate" (
	"id" text PRIMARY KEY NOT NULL,
	"election_id" text NOT NULL,
	"name" text NOT NULL,
	"position" text,
	"bio" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "election_vote" (
	"id" text PRIMARY KEY NOT NULL,
	"election_id" text NOT NULL,
	"user_id" text NOT NULL,
	"candidate_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "election" ADD CONSTRAINT "election_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "election_candidate" ADD CONSTRAINT "election_candidate_election_id_election_id_fk" FOREIGN KEY ("election_id") REFERENCES "public"."election"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "election_vote" ADD CONSTRAINT "election_vote_election_id_election_id_fk" FOREIGN KEY ("election_id") REFERENCES "public"."election"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "election_vote" ADD CONSTRAINT "election_vote_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "election_vote" ADD CONSTRAINT "election_vote_candidate_id_election_candidate_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."election_candidate"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "election_status_idx" ON "election" USING btree ("status");--> statement-breakpoint
CREATE INDEX "election_candidate_election_idx" ON "election_candidate" USING btree ("election_id");--> statement-breakpoint
CREATE UNIQUE INDEX "election_vote_election_user_candidate_uq" ON "election_vote" USING btree ("election_id","user_id","candidate_id");--> statement-breakpoint
CREATE INDEX "election_vote_election_idx" ON "election_vote" USING btree ("election_id");