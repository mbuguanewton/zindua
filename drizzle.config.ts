import { defineConfig } from "drizzle-kit";

if (process.env.NODE_ENV !== "production") {
  try {
    process.loadEnvFile(".env.local");
  } catch {}
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts", // also re-exports the CMS `entries` table
  dbCredentials: { url: process.env.DATABASE_URL! },
});
