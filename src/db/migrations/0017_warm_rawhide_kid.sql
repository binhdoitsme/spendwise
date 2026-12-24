CREATE TABLE "spendwise"."cashback_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"name" text NOT NULL,
	"rate_bps" integer NOT NULL,
	"cap_per_month" numeric,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "spendwise"."transactions" ADD COLUMN "cashback_category_id" text;--> statement-breakpoint
ALTER TABLE "spendwise"."cashback_categories" ADD CONSTRAINT "cashback_categories_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "spendwise"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cashback_categories_account_id_idx" ON "spendwise"."cashback_categories" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cashback_categories_one_default_per_account_idx" ON "spendwise"."cashback_categories" USING btree ("account_id") WHERE "spendwise"."cashback_categories"."is_default" = true;--> statement-breakpoint
ALTER TABLE "spendwise"."transactions" ADD CONSTRAINT "transactions_cashback_category_id_fk" FOREIGN KEY ("cashback_category_id") REFERENCES "spendwise"."cashback_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transactions_account_date_idx" ON "spendwise"."transactions" USING btree ("account","date");