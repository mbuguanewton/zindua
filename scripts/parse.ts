// Pure parsing helpers for the data scripts: no network, no database. Covered by test/parse.test.ts.
import { CATEGORIES } from "../mnml.config.ts";

/** All catalog verticals discovery accepts; anything outside these is filtered out. */
export const FOCUS_CATEGORIES = CATEGORIES;

export type FocusCategory = (typeof FOCUS_CATEGORIES)[number];

export type Lead = {
  title: string;
  url: string;
  homepage?: string | null;
  source: "techcabal" | "techmoran" | "github" | "hackernews" | "ycombinator";
  summary: string;
  found?: string;
  tags?: string[];
  category?: FocusCategory | null;
};

export type Meta = { title: string; description: string; image: string | null; icon: string | null; finalUrl: string };

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, " ")
    .trim();

/** Attributes of every `<tag ...>` in the HTML, lower-cased keys. */
function tags(html: string, tag: string): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  for (const m of html.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, "gi"))) {
    const attrs: Record<string, string> = {};
    for (const a of m[1].matchAll(/([a-zA-Z:-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      attrs[a[1].toLowerCase()] = decode(a[3] ?? a[4] ?? a[5] ?? "");
    }
    out.push(attrs);
  }
  return out;
}

/** Title, description, share image and best icon from a page's own <head>. Pure, for tests. */
export function parseMeta(html: string, pageUrl: string): Meta {
  const head = html.slice(0, 300_000);
  const metas = tags(head, "meta");
  const meta = (...keys: string[]) =>
    keys.map((k) => metas.find((m) => (m.property ?? m.name)?.toLowerCase() === k)?.content).find(Boolean) ?? "";
  const abs = (u: string | undefined) => {
    if (!u) return null;
    try {
      const abs = new URL(u, pageUrl);
      if (abs.protocol === "http:") abs.protocol = "https:"; // avoid mixed content on the site
      return abs.toString();
    } catch {
      return null;
    }
  };
  const links = tags(head, "link");
  const icon =
    links.find((l) => /apple-touch-icon/i.test(l.rel ?? ""))?.href ??
    links
      .filter((l) => /(^|\s)icon(\s|$)/i.test(l.rel ?? "") && !/\.ico(\?|$)/i.test(l.href ?? ""))
      .sort((a, b) => parseInt(b.sizes ?? "0") - parseInt(a.sizes ?? "0"))[0]?.href;

  // Many sites use their logo as the share image; that makes a poor cropped cover, so use it as the icon instead.
  const shareImage = abs(meta("og:image", "og:image:url", "twitter:image", "twitter:image:src"));
  const shareIsLogo = Boolean(shareImage && /logo|favicon|icon/i.test(new URL(shareImage).pathname));

  return {
    title: meta("og:title", "twitter:title") || decode(head.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? ""),
    description: meta("description", "og:description", "twitter:description"),
    image: shareIsLogo ? null : shareImage,
    icon: abs(icon) ?? (shareIsLogo ? shareImage : null),
    finalUrl: pageUrl,
  };
}

/** First sentence of a description, trimmed to fit a one-line tagline. */
export function toTagline(text: string, max = 80): string {
  const first = text.split(/(?<=[.!?])\s/)[0].replace(/[.!]$/, "").trim();
  return first.length <= max ? first : `${first.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export const KENYA = /\b(kenya|kenyan|nairobi|mombasa|kisumu|nakuru|eldoret|m-?pesa|safaricom)\b/i;
const LAUNCH = /\b(launch(es|ed)?|unveil(s|ed)?|introduc(es|ed)|debuts?|rolls? out|new app|platform|startup|built)\b/i;

export const strip = (s: string) =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#8217;|&#039;/g, "'")
    .replace(/&#821[01];/g, "–")
    .replace(/&amp;/g, "&")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Items of an RSS feed that look like a Kenyan product launch. Pure, for tests. */
export function parseRss(xml: string, source: Lead["source"]): Lead[] {
  const out: Lead[] = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const get = (tag: string) => strip(item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? "");
    const title = get("title");
    const summary = get("description").slice(0, 400);
    const text = `${title} ${summary}`;
    if (!KENYA.test(text) || !LAUNCH.test(text)) continue;
    const date = get("pubDate");
    out.push({ title, url: get("link"), source, summary, found: date ? new Date(date).toISOString() : undefined });
  }
  return out;
}


/** Width and height from the first bytes of a PNG, GIF, JPEG or WebP, or null. */
export function imageSize(b: Uint8Array): { width: number; height: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const ascii = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
  if (b.length >= 24 && ascii(1, 3) === "PNG") return { width: v.getUint32(16), height: v.getUint32(20) };
  if (b.length >= 10 && ascii(0, 3) === "GIF") return { width: v.getUint16(6, true), height: v.getUint16(8, true) };
  if (b.length >= 30 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    const kind = ascii(12, 4);
    if (kind === "VP8 ") return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
    if (kind === "VP8L") {
      const n = v.getUint32(21, true);
      return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1 };
    }
    if (kind === "VP8X") return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let o = 2;
    while (o + 9 < b.length) {
      if (b[o] !== 0xff) return null;
      const marker = b[o + 1];
      const len = v.getUint16(o + 2);
      // Start-of-frame markers carry the size (C0–CF, except C4, C8 and CC).
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: v.getUint16(o + 7), height: v.getUint16(o + 5) };
      }
      o += 2 + len;
    }
  }
  return null;
}

/** Whether a share image works as a card cover: big enough and landscape (logos are small or square). */
export function goodCover(size: { width: number; height: number } | null): boolean {
  if (!size) return true; // unknown format (e.g. SVG): give it the benefit of the doubt
  return size.width >= 600 && size.width / size.height >= 1.2;
}

export type YcCompany = {
  name: string;
  website: string | null;
  url: string;
  one_liner: string | null;
  batch: string | null;
  status: string | null;
  all_locations: string | null;
  launched_at?: number | null;
  industries?: string[];
  tags?: string[];
};

/** Active YC companies based in Kenya, as leads. Pure, for tests. */
export function ycLeads(companies: YcCompany[]): Lead[] {
  return companies
    .filter((c) => /kenya/i.test(c.all_locations ?? "") && c.status === "Active" && c.website)
    .map((c) => {
      const tags = [...new Set([...(c.industries ?? []), ...(c.tags ?? [])])];
      return {
        title: c.name,
        url: c.url,
        homepage: c.website,
        source: "ycombinator" as const,
        summary: `${c.one_liner ?? ""} (YC ${c.batch ?? ""}, ${c.all_locations})`.trim(),
        found: c.launched_at ? new Date(c.launched_at * 1000).toISOString() : undefined,
        ...(tags.length ? { tags } : {}),
      };
    });
}

// Hosts that are articles, social profiles, gists or link trees rather than product sites.
const NON_PRODUCT_HOSTS = new Set([
  "medium.com",
  "substack.com",
  "dev.to",
  "linktr.ee",
  "gist.github.com",
  "youtube.com",
  "youtu.be",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "facebook.com",
  "instagram.com",
  "reddit.com",
]);

/** True if a candidate homepage points at a post, forum thread, gist or social profile rather than a product. */
export function isBadHomepage(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    if (NON_PRODUCT_HOSTS.has(host)) return true;
    if (/^\/t\/[^/]+\/\d+/.test(u.pathname)) return true; // Discourse forum thread
    return false;
  } catch {
    return true;
  }
}

/** GitHub profile READMEs, portfolios, course work, spam bots and clones: not products. */
export function isNoiseRepo(fullName: string): boolean {
  const [owner, name = ""] = fullName.toLowerCase().split("/");
  return (
    owner === name ||
    /portfoli|portifoli|landing|clone|tutorial|course|resume|\bcv\b|dashboard$|website$|assignment|practice|dotfiles|interview|-xmd$|xmd$/.test(
      name,
    )
  );
}

const NOISE_TEXT =
  /\b(interview (solution|test|challenge|task)|take-?home|coding challenge|portfolio|coursework|assignment|book\s?club|moneybelt|safaris?|hotels? and lodges|computer labs in schools|swahili dictionary|friendship app|dating app|whatsapp.{0,25}(multi-?device|md)\s*bot|\bbaileys\b|\bxmd\b|industry (project|initiative|consortium)|social network(ing)?|educational guide|landing page)\b/i;

// Ordered so dev SDKs/libraries and domain-specific verticals classify accurately before generic fallbacks.
const DEV_ARTIFACT_RULES: RegExp =
  /\b(\bsdk\b|api (wrapper|client|package|sdk|docs)|flutter plugin|wordpress plugin|package manager|docker alternative|devsecops|security auditor|dev\s?tools?|documentation platform|restful api|cli tool|python library|offline libraries|self-decrypting|webcrypto)\b/i;

const CATEGORY_RULES: readonly [FocusCategory, RegExp][] = [
  [
    "Health",
    /\b(healthtech|health\s*tech|healthcare|health insurance|telemedicine|telehealth|clinics?|medical|pharmacy|medicine|diagnostics?|patients?|ehr|emr|biotech)\b/i,
  ],
  [
    "Agritech",
    /\b(agritech|agri-?tech|agriculture|agricultural|farming|farmers?|livestock|dairy|crops?|harvest|irrigation|agribusiness|smallholder|cold chain|fertilizer)\b/i,
  ],
  [
    "Proptech",
    /\b(proptech|real estate|property management|landlords?|tenants?|rentals?|housing|apartments?|mortgage|lease management)\b/i,
  ],
  [
    "Mobility",
    /\b(mobility|ride-?hail(ing)?|rides?|matatu|boda|electric bus(es)?|ev\b|transit|commut(e|ing)|fleet|logistics|trucking|trucks?|cargo|freight|bus tickets?|train tickets?|flight tickets?|deliveries|last-?mile)\b/i,
  ],
  [
    "Edtech",
    /\b(edtech|ed-?tech|e-?learning|online school|k12|school management|learning analytics|learning platform|tutoring|universit(y|ies)|lms\b|classroom|exam prep|education)\b/i,
  ],
  [
    "Fintech",
    /\b(fintech|m-?pesa|daraja|pesalink|mobile money|payments?|paybill|stk push|neobank|digital bank(ing)?|banking|wallet|lending|loans?|microfinance|credit|sacco|chama|forex|remittance|payroll|expense|spend management|invoic(e|ing)|billing|checkout|stablecoin|crypto|etims|kra|accounting|bookkeeping|ledger|insurtech|insurance|wealth|investing|finance|financial)\b/i,
  ],
  [
    "Commerce",
    /\b(e-?commerce|online store|online shop|storefront|marketplace|retail(er)?s?|merchants?|dukas?|shopkeeper|point of sale|\bpos\b|inventory management|wholesale|b2b commerce|sourcing|rfq|fulfillment|dropshipping|order management)\b/i,
  ],
  [
    "AI",
    /\b(artificial intelligence|\bai\b|llms?|large language models?|machine learning|\bml\b|nlp|whisper|transcription|speech-to-text|voice ai|computer vision|generative|coding agent|agent-?native|chatbot|copilot|neural|deep learning|\brag\b|sota models?)\b/i,
  ],
  [
    "Marketing",
    /\b(marketing|martech|adtech|seo\b|email campaigns?|sms marketing|bulk sms|social media management|lead generation|newsletter|copywriting|brand campaigns?|affiliate|growth tools?|utm|landing page builder)\b/i,
  ],
  [
    "Media",
    /\b(creator(s)?\b|influencer|podcast(s|ing)?|streaming|newsroom|journalism|crowdsourcing|crisis mapping|civic tech|citizen-?science|open data|publishing platform|media platform)\b/i,
  ],
  [
    "Productivity",
    /\b(productivity|workflow|automation|spreadsheets?|scheduling|task management|project management|note-?taking|\bcrm\b|\berp\b|human resources|hr platform|grant applications?|time tracking|workspace|calendar|document management|compliance)\b/i,
  ],
  [
    "Dev tools",
    /\b(dev\s?tools?|developers?|devops|devsecops|\bsdk\b|\bapi\b|\bcli\b|package manager|docker|containers?|webhook|security auditor|code generator|compiler|linter|debugger|proxy|wrapper|plugin|restful|graphql|database|infrastructure|webcrypto|python library|offline libraries)\b/i,
  ],
];

function matchCategory(text: string): FocusCategory | null {
  if (!text.trim()) return null;
  if (DEV_ARTIFACT_RULES.test(text)) return "Dev tools";
  for (const [category, re] of CATEGORY_RULES) {
    if (re.test(text)) return category;
  }
  return null;
}

/**
 * Classifies a lead into one of the 8 focus categories, or null if it falls outside our focus.
 * Checks high-signal fields (title + tags) first so passing mentions in long body text don't misclassify it.
 */
export function classifyFocusCategory(l: Pick<Lead, "title" | "summary" | "tags">): FocusCategory | null {
  const highSignal = [l.title, ...(l.tags ?? [])].join(" ");
  const cleanSummary = l.summary.replace(/\s*\([^()]*\)\s*$/, "").trim();
  // If the full text explicitly indicates a dev SDK/wrapper/plugin (e.g. "mpesa-rust" + "MPESA API sdk in Rust"), prefer Dev tools.
  if (DEV_ARTIFACT_RULES.test(`${highSignal} ${cleanSummary}`)) return "Dev tools";
  return matchCategory(highSignal) ?? matchCategory(cleanSummary);
}

export type DropReason = "bad-url" | "noise" | "off-category";

/**
 * Filters discovery leads down to real products in our 8 focus verticals, attaching the inferred category.
 * Pure, for tests.
 */
export function filterLeads(leads: Lead[]): {
  kept: (Lead & { category: FocusCategory })[];
  dropped: { lead: Lead; reason: DropReason }[];
} {
  const kept: (Lead & { category: FocusCategory })[] = [];
  const dropped: { lead: Lead; reason: DropReason }[] = [];
  for (const lead of leads) {
    if (isBadHomepage(lead.homepage)) {
      dropped.push({ lead, reason: "bad-url" });
      continue;
    }
    const text = [lead.title, lead.summary, ...(lead.tags ?? [])].join(" ");
    if ((lead.source === "github" && isNoiseRepo(lead.title)) || NOISE_TEXT.test(text)) {
      dropped.push({ lead, reason: "noise" });
      continue;
    }
    const category = lead.category ?? classifyFocusCategory(lead);
    if (!category) {
      dropped.push({ lead, reason: "off-category" });
      continue;
    }
    kept.push({ ...lead, category });
  }
  return { kept, dropped };
}

const CHANNEL: Record<Lead["source"], string> = {
  techcabal: "TechCabal",
  techmoran: "TechMoran",
  github: "GitHub",
  hackernews: "Hacker News",
  ycombinator: "Y Combinator",
};

/**
 * A lead as the fields of a draft product. Description is left for review (and scripts/enrich.ts);
 * a lead with no product site gets no website rather than a news or HN link.
 */
export function leadToProduct(l: Lead) {
  const github = l.source === "github";
  const name = github ? (l.title.split("/").pop() ?? l.title) : l.title;
  const summary = l.summary.replace(/\s*\([^()]*\)\s*$/, "").trim(); // drop "(★ 40, …)" / "(YC W24, …)"
  const category = l.category ?? classifyFocusCategory(l);
  return {
    name,
    tagline: toTagline(summary || name),
    website: l.homepage || null,
    ...(category ? { category } : {}),
    repo: github ? l.url : null,
    internal: {
      source: "discover" as const,
      sourceUrl: l.url,
      submitter: "",
      notes: `Found on ${CHANNEL[l.source]}${l.found ? `, ${l.found.slice(0, 10)}` : ""}. ${l.summary}`.trim(),
      rejected: false,
    },
  };
}

// Hosts that link to many different products, so a matching hostname says nothing.
const SHARED = new Set([
  "github.com",
  "news.ycombinator.com",
  "ycombinator.com",
  "techcabal.com",
  "techmoran.com",
  "play.google.com",
  "apps.apple.com",
  "linktr.ee",
]);

const hostOf = (url: string | null | undefined) => {
  try {
    const h = new URL(url ?? "").hostname.replace(/^www\./, "");
    return SHARED.has(h) ? null : h;
  } catch {
    return null;
  }
};

export type Known = { name?: string; website?: string | null; repo?: string | null; internal?: { sourceUrl?: string | null } | null };

/** Everything that identifies the products we already have, drafts and rejected ones included. */
export function knownKeys(products: Known[]): Set<string> {
  const keys = new Set<string>();
  for (const p of products) {
    for (const url of [p.internal?.sourceUrl, p.repo]) if (url) keys.add(`url:${url}`);
    const host = hostOf(p.website);
    if (host) keys.add(`host:${host}`);
    if (p.name) keys.add(`name:${nameKey(p.name)}`);
  }
  return keys;
}

const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * Whether a lead is already a product: same source link, same repo, same product site, or (outside GitHub,
 * where names like "mpesa" are shared by unrelated repos) the same name, e.g. one project posted twice on HN.
 */
export function isKnown(l: Lead, keys: Set<string>): boolean {
  const host = hostOf(l.homepage);
  return (
    keys.has(`url:${l.url}`) ||
    Boolean(host && keys.has(`host:${host}`)) ||
    (l.source !== "github" && keys.has(`name:${nameKey(leadToProduct(l).name)}`))
  );
}
