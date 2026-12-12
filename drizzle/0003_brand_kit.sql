ALTER TABLE "brands" ADD COLUMN "fonts" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "logo_id" uuid;--> statement-breakpoint
ALTER TABLE "brands" ADD COLUMN "rules" text DEFAULT '' NOT NULL;