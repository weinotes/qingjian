ALTER TABLE "fee_order" ALTER COLUMN "member_type_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "fee_order" ADD COLUMN "activity_id" text;--> statement-breakpoint
ALTER TABLE "fee_order" ADD CONSTRAINT "fee_order_activity_id_activity_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activity"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fee_order_activity_idx" ON "fee_order" USING btree ("activity_id");