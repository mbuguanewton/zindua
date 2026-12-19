import "server-only";
import { neon } from "@neondatabase/serverless";
import type { Database } from "@n3wtou/mnml-cms/next";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

let db: Database | undefined;

/** Neon over HTTP in production, a plain Postgres pool for local development. Created on first use. */
export function getDb(): Database {
  if (db) return db;
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  db = (url.includes("neon.tech") ? drizzleNeon(neon(url)) : drizzlePg(new Pool({ connectionString: url }))) as Database;
  return db;
}
