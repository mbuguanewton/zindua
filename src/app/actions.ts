"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { and, count, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { initialValues, slugify } from "@n3wtou/mnml-cms";
import { drizzleStorage } from "@n3wtou/mnml-cms/next";
import config, { CATEGORIES } from "../../mnml.config";
import { cms } from "@/mnml";
import { getDb } from "@/db";
import { submissions, votes } from "@/db/schema";
import { VOTER_COOKIE, clientIp, hash } from "@/lib/data";
import { hostname } from "@/lib/catalog";

const HOUR = 3_600_000;

export type VoteResult = { votes: number; voted: boolean } | { error: string };

/** Upvote a product, or take the upvote back. Anonymous: one vote per browser, rate-limited per IP. */
export async function toggleVote(slug: string): Promise<VoteResult> {
  if (typeof slug !== "string" || !(await cms.getEntry("products", slug))) return { error: "Unknown product." };

  const jar = await cookies();
  let id = jar.get(VOTER_COOKIE)?.value;
  if (!id) {
    id = randomUUID();
    jar.set(VOTER_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 * 2, path: "/" });
  }
  const voter = hash(id);
  const ip = await clientIp();
  const db = getDb();
  const mine = and(eq(votes.product, slug), eq(votes.voter, voter));

  const [existing] = await db.select({ product: votes.product }).from(votes).where(mine);
  if (existing) {
    await db.delete(votes).where(mine);
  } else {
    const [{ n }] = await db
      .select({ n: count() })
      .from(votes)
      .where(and(eq(votes.ip, ip), gt(votes.createdAt, new Date(Date.now() - HOUR))));
    if (Number(n) >= 60) return { error: "Too many votes from your network. Try again in a bit." };
    await db.insert(votes).values({ product: slug, voter, ip }).onConflictDoNothing();
  }

  const [{ n: total }] = await db.select({ n: count() }).from(votes).where(eq(votes.product, slug));
  return { votes: Number(total), voted: !existing };
}

const Submission = z.object({
  name: z.string("Add the product's name.").trim().min(2, "Add the product's name.").max(60),
  website: z.url("Add a full link, like https://example.co.ke").max(200),
  tagline: z.string("Describe it in a few words.").trim().min(8, "Describe it in a few words.").max(90, "Keep the tagline under 90 characters."),
  category: z.enum(CATEGORIES, "Pick a category."),
  screenshots: z.url("Add a full link, like https://drive.google.com/…").max(300).optional(),
  city: z.string().trim().max(40).optional(),
  maker: z.string().trim().max(80).optional(),
  contact: z.string().trim().max(120).optional(),
});

export type SubmitState = { ok: true; name: string } | { ok: false; errors: Record<string, string>; values: Record<string, string> } | null;

/** The public submit form. Creates a draft product for an editor to review in /admin. */
export async function submitProduct(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  // Bots fill every field; people never see this one.
  if (form.get("company")) return { ok: true, name: String(form.get("name") ?? "") };

  const values = Object.fromEntries(
    [...form].filter(([k, v]) => typeof v === "string" && v !== "" && k !== "company"),
  ) as Record<string, string>;
  const fail = (errors: Record<string, string>): SubmitState => ({ ok: false, errors, values });
  const parsed = Submission.safeParse(values);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= issue.message;
    return fail(errors);
  }
  const s = parsed.data;

  const db = getDb();
  const ip = await clientIp();
  const [{ n }] = await db
    .select({ n: count() })
    .from(submissions)
    .where(and(eq(submissions.ip, ip), gt(submissions.createdAt, new Date(Date.now() - 24 * HOUR))));
  if (Number(n) >= 5) return fail({ form: "That's a lot of submissions for one day. Try again tomorrow." });

  const existing = await cms.listEntries("products", { all: true });
  const host = hostname(s.website);
  if (existing.some((p) => p.entry.website && hostname(p.entry.website) === host)) {
    return fail({ website: "That product is already listed or waiting for review." });
  }

  const data = {
    ...initialValues(config.products.fields),
    name: s.name,
    tagline: s.tagline,
    website: s.website,
    category: s.category,
    city: s.city || "Nairobi",
    internal: {
      source: "submission",
      sourceUrl: null,
      screenshotsLink: s.screenshots ?? null,
      submitter: [s.maker, s.contact].filter(Boolean).join(" · "),
      notes: "",
    },
  };

  const storage = drizzleStorage(getDb);
  const base = slugify(s.name) || "product";
  let slug = base;
  for (let i = 2; !(await storage.insertIfAbsent("products", slug, data, "draft")); i++) {
    if (i > 20) return fail({ form: "Could not save that. Please try again." });
    slug = `${base}-${i}`;
  }
  await db.insert(submissions).values({ ip, slug });
  return { ok: true, name: s.name };
}
