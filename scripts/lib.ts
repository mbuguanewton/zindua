// Shared helpers for the data scripts. Run them with plain Node (22.18+ strips the types):
//   node scripts/seed.ts
import { existsSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import pg from "pg";
import { initialValues, slugify } from "@n3wtou/mnml-cms";
import { drizzleStorage } from "@n3wtou/mnml-cms/sync";
import config from "../mnml.config.ts";
import { goodCover, imageSize, isKnown, knownKeys, leadToProduct, parseMeta, type Known, type Lead, type Meta } from "./parse.ts";

export { parseMeta, type Meta };

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (see .env.example).");

const pool = url.includes("neon.tech") ? null : new pg.Pool({ connectionString: url });
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- both drivers satisfy the CMS's Database type
export const db: any = pool ? drizzlePg(pool) : drizzleNeon(neon(url));
export const storage = drizzleStorage(() => db);
export const close = () => pool?.end();

/**
 * Saves leads as draft products (Found via: discover), skipping any product we already have, drafts and
 * rejected ones included. Publishing a draft in the admin is what lists it. Returns what it added.
 */
export async function addDrafts(leads: (Lead & { rejected?: boolean })[]) {
  const keys = knownKeys((await storage.readRows("products")).map((r) => r.data as Known));
  const base = initialValues(config.products.fields);
  const added: { slug: string; lead: Lead }[] = [];
  for (const lead of leads) {
    if (isKnown(lead, keys)) continue;
    const p = leadToProduct(lead);
    const data = { ...base, ...p, internal: { ...base.internal, ...p.internal, rejected: lead.rejected ?? false } };
    const stem = slugify(p.name).slice(0, 60) || "product";
    let slug = stem;
    for (let i = 2; !(await storage.insertIfAbsent("products", slug, data, "draft")); i++) slug = `${stem}-${i}`;
    for (const k of knownKeys([data])) keys.add(k);
    added.push({ slug, lead });
  }
  return added;
}

export const UA = "Mozilla/5.0 (compatible; ZinduaBot/0.1)";

export async function fetchMeta(url: string): Promise<Meta | null> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": UA, accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html")) return null;
    const meta = parseMeta(await res.text(), res.url);
    // Drop share images that are really logos: the same file as the icon, small, or square.
    if (meta.image && (meta.image === meta.icon || !goodCover(await probeImage(meta.image)))) {
      meta.icon ??= meta.image;
      meta.image = null;
    }
    return meta;
  } catch {
    return null;
  }
}

/** The pixel size of a remote image, reading only its first 64 KB. */
async function probeImage(url: string) {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, range: "bytes=0-65535" }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok || !res.body) return null;
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (total < 65_536) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.length;
    }
    await reader.cancel().catch(() => {});
    const buf = new Uint8Array(total);
    let o = 0;
    for (const c of chunks) buf.set(c, (o += c.length) - c.length);
    return imageSize(buf);
  } catch {
    return null;
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
