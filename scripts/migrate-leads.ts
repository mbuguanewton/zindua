// One-off: turns the old Leads collection into draft products (Found via: discover), then deletes the leads.
// Leads triaged "skip" become Rejected drafts. Safe to re-run: anything already a product is skipped, and a
// lead is only deleted once a product for it exists.
//   node scripts/migrate-leads.ts [--dry]
import { addDrafts, close, storage } from "./lib.ts";
import type { Lead } from "./parse.ts";

type OldLead = Lead & { triage?: "new" | "added" | "skip" | null };

const dry = process.argv.includes("--dry");
const rows = await storage.readRows("leads");
const leads = rows.map((r) => {
  const d = r.data as OldLead;
  return {
    slug: r.slug,
    lead: {
      title: d.title,
      url: d.url,
      homepage: d.homepage ?? null,
      source: d.source,
      summary: d.summary ?? "",
      found: d.found ?? undefined,
      rejected: d.triage === "skip",
    },
  };
});

if (dry) {
  console.log(`${leads.length} leads would move to Products as drafts (minus any already there).`);
} else {
  const added = await addDrafts(leads.map((l) => l.lead));
  for (const { slug, lead } of added) console.log(`  + ${lead.title} → ${slug}`);
  // Every lead is now a product, either just added or already there, so the lead rows can go.
  for (const { slug } of leads) await storage.remove("leads", slug);
  console.log(`\n${leads.length} leads: ${added.length} new drafts, ${leads.length - added.length} already in Products. Leads removed.`);
}
await close();
