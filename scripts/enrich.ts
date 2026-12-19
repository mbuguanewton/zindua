// Fills in a missing logo, cover or description from each product's own homepage, e.g. after you
// approve a submission. Never overwrites something an editor has set.
//   node scripts/enrich.ts            all products with gaps
//   node scripts/enrich.ts some-slug  just one
import { close, fetchMeta, sleep, storage } from "./lib.ts";

type Img = { url: string; alt: string } | null;
type Product = {
  name: string;
  website: string | null;
  logo: Img;
  cover: Img;
  description: string;
  internal?: { rejected?: boolean };
};

const only = process.argv[2];
const rows = (await storage.readRows("products")).filter((r) => !only || r.slug === only);
let changed = 0;

for (const row of rows) {
  const p = row.data as Product;
  if (!p.website || p.internal?.rejected || (p.logo && p.cover && p.description)) continue;
  const meta = await fetchMeta(p.website);
  if (!meta) {
    console.log(`? ${p.name}: ${p.website} did not respond`);
    continue;
  }
  const next = {
    ...p,
    logo: p.logo ?? (meta.icon ? { url: meta.icon, alt: `${p.name} logo` } : null),
    cover: p.cover ?? (meta.image ? { url: meta.image, alt: p.name } : null),
    description: p.description || meta.description,
  };
  if (JSON.stringify(next) !== JSON.stringify(p)) {
    await storage.upsert("products", row.slug, next, row.status);
    changed++;
    console.log(`✓ ${p.name}`);
  }
  await sleep(300);
}

console.log(`\n${changed} product${changed === 1 ? "" : "s"} updated.`);
await close();
