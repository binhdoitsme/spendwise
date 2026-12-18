import "dotenv/config";
import { defineConfig } from "drizzle-kit";

const baseSchema = process.env.BASE_SCHEMA ?? "spendwise";

const databaseUrl = new URL(process.env.DATABASE_URL!);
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
