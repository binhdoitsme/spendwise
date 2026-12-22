import "dotenv/config";
import { defineConfig } from "drizzle-kit";
import { normalizeSslMode } from "./src/db/connection-url";

const baseSchema = process.env.BASE_SCHEMA ?? "spendwise";

// Migrations connect through drizzle-orm/node-postgres (pg), so apply the
// same sslmode normalization the app pool uses to avoid the pg warning.
const databaseUrl = new URL(normalizeSslMode(process.env.DATABASE_URL!)!);
databaseUrl.searchParams.set("options", `-c search_path=${baseSchema},public`);

export default defineConfig({
  out: "./src/db/migrations",
  schema: ["./src/**/schemas.ts"],
  casing: "snake_case",
  dialect: "postgresql",
  dbCredentials: {
    url: databaseUrl.toString(),
  },
  migrations: {
    schema: baseSchema,
  },
  schemaFilter: baseSchema,
});
