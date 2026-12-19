import "server-only";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { count, eq, inArray } from "drizzle-orm";
import { cms } from "@/mnml";
import { getDb } from "@/db";
import { votes } from "@/db/schema";
import { faviconFor, type Card } from "@/lib/catalog";

export const VOTER_COOKIE = "ph_voter";

export function hash(value: string): string {
  return createHash("sha256")
    .update(`${process.env.VOTE_SALT ?? ""}:${value}`)
    .digest("hex")
    .slice(0, 32);
}

/** The hashed voter id from the cookie, or null if this browser has never voted. */
export async function currentVoter(): Promise<string | null> {
  const id = (await cookies()).get(VOTER_COOKIE)?.value;
  return id ? hash(id) : null;
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return hash(h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown");
}

async function voteState(slugs: string[]) {
  if (!slugs.length) return { counts: new Map<string, number>(), mine: new Set<string>() };
  const db = getDb();
  const voter = await currentVoter();
  const [rows, own] = await Promise.all([
    db
      .select({ product: votes.product, n: count() })
      .from(votes)
      .where(inArray(votes.product, slugs))
      .groupBy(votes.product),
    voter ? db.select({ product: votes.product }).from(votes).where(eq(votes.voter, voter)) : [],
  ]);
  return {
    counts: new Map(rows.map((r) => [r.product, Number(r.n)])),
    mine: new Set(own.map((r) => r.product)),
  };
}

type ProductEntry = NonNullable<Awaited<ReturnType<typeof cms.getEntry<"products">>>>;

async function toCards(rows: { slug: string; entry: ProductEntry; added?: Date }[]): Promise<Card[]> {
  const slugs = rows.map((r) => r.slug);
  const makerSlugs = [...new Set(rows.flatMap((r) => r.entry.makers))];
  const [{ counts, mine }, makers] = await Promise.all([
    voteState(slugs),
    makerSlugs.length ? cms.getEntries("makers", makerSlugs) : [],
  ]);
  const makerName = new Map(makers.map((m) => [m.slug, m.entry.name]));

  return rows.map(({ slug, entry: e, added }) => ({
    slug,
    name: e.name,
    tagline: e.tagline,
    website: e.website ?? "",
    logo: e.logo?.url ?? (e.website ? faviconFor(e.website) : null),
    cover: e.cover?.url ?? e.screenshots[0]?.image?.url ?? null,
    category: e.category ?? "Other",
    platforms: e.platforms,
    pricing: e.pricing,
    city: e.city || "Kenya",
    launched: e.launched,
    mpesa: e.mpesa,
    repo: e.repo,
    featured: e.featured,
    makers: e.makers.filter((m) => makerName.has(m)).map((m) => ({ slug: m, name: makerName.get(m)! })),
    votes: counts.get(slug) ?? 0,
    voted: mine.has(slug),
    added: (added ?? new Date()).toISOString(),
  }));
}

/** Every published product as a card, with live vote counts. */
export async function getCards(): Promise<Card[]> {
  const rows = await cms.listEntries("products");
  return toCards(rows.map((r) => ({ ...r, added: r.createdAt ?? undefined })));
}

export async function getProduct(slug: string) {
  const entry = await cms.getEntry("products", slug);
  if (!entry) return null;
  const [card] = await toCards([{ slug, entry }]);
  return { entry, card };
}
