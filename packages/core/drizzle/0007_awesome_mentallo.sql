CREATE TABLE "donation" (
	"id" text PRIMARY KEY NOT NULL,
	"donor_name" text NOT NULL,
	"amount" integer NOT NULL,
	"purpose" text,
	"method" text DEFAULT 'bank_transfer' NOT NULL,
	"received_at" date,
	"note" text,
	"recorded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "donation_method_check" CHECK ("donation"."method" in ('bank_transfer','cash','other'))
);
--> statement-breakpoint
ALTER TABLE "donation" ADD CONSTRAINT "donation_recorded_by_user_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "donation_received_idx" ON "donation" USING btree ("received_at");