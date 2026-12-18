-- Remove links to accounts that no longer exist, then enforce the
-- relationship so deleting an account removes its journal links.
DELETE FROM "spendwise"."journal_accounts"
WHERE "account_id" NOT IN (SELECT "id" FROM "spendwise"."accounts");
--> statement-breakpoint
ALTER TABLE "spendwise"."journal_accounts"
  ADD CONSTRAINT "journal_accounts_account_id_fk"
  FOREIGN KEY ("account_id") REFERENCES "spendwise"."accounts"("id")
  ON DELETE CASCADE ON UPDATE NO ACTION;
