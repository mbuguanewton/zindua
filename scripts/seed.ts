// Seeds the catalog with well-known Kenyan products, then fills logo, cover and description from each
// product's own homepage. Products whose site doesn't respond are saved as drafts for a person to check.
// Existing entries are never overwritten, so it is safe to run again.
//   node scripts/seed.ts
import { initialValues, slugify } from "@n3wtou/mnml-cms";
import config from "../mnml.config.ts";
import { close, fetchMeta, sleep, storage } from "./lib.ts";

type Seed = {
  name: string;
  website: string;
  tagline: string;
  category: (typeof import("../mnml.config.ts").CATEGORIES)[number];
  platforms?: string[];
  pricing?: "Free" | "Freemium" | "Paid" | "Open source";
  city?: string;
  mpesa?: boolean;
  repo?: string;
  playStore?: string;
  featured?: boolean;
  sourceUrl?: string;
};

const SEEDS: Seed[] = [
  { name: "M-KOPA", website: "https://www.m-kopa.com", tagline: "Pay-as-you-go smartphones, solar and loans for everyday earners", category: "Fintech", platforms: ["Android", "USSD"], mpesa: true, featured: true },
  { name: "Africa's Talking", website: "https://africastalking.com", tagline: "SMS, USSD, voice and airtime APIs for developers across Africa", category: "Dev tools", platforms: ["API", "USSD"], pricing: "Paid", repo: "https://github.com/AfricasTalkingLtd", featured: true },
  { name: "Ushahidi", website: "https://www.ushahidi.com", tagline: "Open-source crowdsourcing and crisis mapping, born in Nairobi", category: "Media", platforms: ["Web", "Android", "iOS"], pricing: "Open source", repo: "https://github.com/ushahidi/platform", featured: true },
  { name: "Kopo Kopo", website: "https://kopokopo.co.ke", tagline: "Payments, cash advances and tools for M-Pesa merchants", category: "Fintech", platforms: ["Web", "Android", "API"], mpesa: true },
  { name: "BuuPass", website: "https://buupass.com", tagline: "Book bus, train and flight tickets across East Africa", category: "Mobility", platforms: ["Web", "Android", "iOS"], mpesa: true },
  { name: "IntaSend", website: "https://intasend.com", tagline: "Collect and send payments over M-Pesa and cards with one API", category: "Fintech", platforms: ["API", "Web"], mpesa: true, pricing: "Paid", repo: "https://github.com/IntaSend" },
  { name: "Pesapal", website: "https://www.pesapal.com", tagline: "Online and in-store payments for African businesses", category: "Fintech", platforms: ["Web", "API"], mpesa: true, pricing: "Paid" },
  { name: "WorkPay", website: "https://www.myworkpay.com", tagline: "Payroll, HR and compliance for teams across Africa", category: "Productivity", platforms: ["Web", "Android", "iOS"], pricing: "Paid" },
  { name: "Apollo Agriculture", website: "https://www.apolloagriculture.com", tagline: "Inputs, credit and advice for small-scale farmers", category: "Agritech", platforms: ["Android", "USSD"], mpesa: true },
  { name: "Zeraki", website: "https://zeraki.app", tagline: "School management and learning analytics for African schools", category: "Edtech", platforms: ["Web", "Android"], pricing: "Paid" },
  { name: "Little", website: "https://little.africa", tagline: "Rides, deliveries and payments in one Kenyan super app", category: "Mobility", platforms: ["Android", "iOS"], mpesa: true },
  { name: "BasiGo", website: "https://www.basi-go.com", tagline: "Electric buses for Nairobi with pay-as-you-drive financing", category: "Mobility" },
  { name: "Amitruck", website: "https://amitruck.com", tagline: "Book trucks and track cargo deliveries across Kenya", category: "Mobility", platforms: ["Web", "Android"], mpesa: true },
  { name: "MyDawa", website: "https://mydawa.com", tagline: "Order medicine and wellness products with delivery across Kenya", category: "Health", platforms: ["Web", "Android", "iOS"], mpesa: true },
  { name: "Ilara Health", website: "https://www.ilarahealth.com", tagline: "Affordable diagnostics and tools for clinics across Africa", category: "Health" },
  { name: "Kwara", website: "https://kwara.com", tagline: "Digital banking software for SACCOs and their members", category: "Fintech", platforms: ["Web", "Android"], mpesa: true, pricing: "Paid" },
  { name: "Pezesha", website: "https://pezesha.com", tagline: "Working-capital loans for small businesses", category: "Fintech", platforms: ["Web", "API"], mpesa: true },
  { name: "Mookh", website: "https://mookh.com", tagline: "Sell tickets, merch and digital goods, paid by M-Pesa", category: "Commerce", platforms: ["Web"], mpesa: true },
  { name: "Wowzi", website: "https://www.wowzi.co", tagline: "Pay everyday creators to run campaigns for brands", category: "Media", platforms: ["Web", "Android"] },
  { name: "Kotani Pay", website: "https://kotanipay.com", tagline: "On and off-ramp between stablecoins and mobile money", category: "Fintech", platforms: ["API", "USSD"], mpesa: true },
  { name: "Craydel", website: "https://craydel.com", tagline: "Find, compare and apply to universities with guided counselling", category: "Edtech", platforms: ["Web"] },
  { name: "Fuzu", website: "https://www.fuzu.com", tagline: "Jobs, learning and career guidance for African professionals", category: "Productivity", platforms: ["Web", "Android", "iOS"], pricing: "Freemium" },
  { name: "Daraja", website: "https://developer.safaricom.co.ke", tagline: "Safaricom's developer portal for the M-Pesa APIs", category: "Dev tools", platforms: ["API"], mpesa: true, pricing: "Free" },
  { name: "Sanifu", website: "https://sanifu.ai", tagline: "AI that turns orders from email, WhatsApp and PDFs into ERP entries", category: "AI", platforms: ["Web", "WhatsApp"], pricing: "Paid", sourceUrl: "https://www.ycombinator.com/companies/sanifu" },
  { name: "Source.ke", website: "https://source.ke", tagline: "Find suppliers, RFQs and sourcing opportunities in Kenya", category: "Commerce", platforms: ["Web"], sourceUrl: "https://www.producthunt.com/products/source-ke" },
];

// Site copy, editable under "Site" in the admin.
await storage.insertIfAbsent("settings", "singleton", initialValues(config.settings.fields), "published");

const base = initialValues(config.products.fields);
let published = 0;
let drafts = 0;
let skipped = 0;

for (const s of SEEDS) {
  const slug = slugify(s.name);
  if (await storage.readRow("products", slug)) {
    skipped++;
    continue;
  }
  const meta = await fetchMeta(s.website);
  const data = {
    ...base,
    name: s.name,
    tagline: s.tagline,
    website: s.website,
    category: s.category,
    platforms: s.platforms ?? [],
    pricing: s.pricing ?? null,
    city: s.city ?? "Nairobi",
    mpesa: s.mpesa ?? false,
    repo: s.repo ?? null,
    playStore: s.playStore ?? null,
    featured: s.featured ?? false,
    logo: meta?.icon ? { url: meta.icon, alt: `${s.name} logo` } : null,
    cover: meta?.image ? { url: meta.image, alt: `${s.name}` } : null,
    description: meta?.description ?? "",
    internal: {
      source: "seed",
      sourceUrl: s.sourceUrl ?? null,
      submitter: "",
      notes: meta ? "Description, logo and cover were pulled from the product's homepage. Check and rewrite." : `Site did not respond when seeding (${new Date().toISOString().slice(0, 10)}). Check it is still live.`,
    },
  };
  const status = meta ? "published" : "draft";
  await storage.insertIfAbsent("products", slug, data, status);
  if (meta) published++;
  else drafts++;
  console.log(`${meta ? "✓" : "?"} ${s.name}${meta ? "" : "  (unreachable, saved as draft)"}${meta && !meta.image ? "  (no cover image)" : ""}`);
  await sleep(300);
}

console.log(`\n${published} published, ${drafts} drafts, ${skipped} already there.`);
await close();
