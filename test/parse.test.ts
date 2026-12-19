import { describe, expect, it } from "vite-plus/test";
import {
  FOCUS_CATEGORIES,
  classifyFocusCategory,
  filterLeads,
  goodCover,
  imageSize,
  isBadHomepage,
  isKnown,
  isNoiseRepo,
  knownKeys,
  leadToProduct,
  parseMeta,
  parseRss,
  toTagline,
  ycLeads,
  type Lead,
  type YcCompany,
} from "../scripts/parse";

describe("parseMeta", () => {
  const html = `<html><head>
    <title>Fallback &amp; title</title>
    <meta property="og:title" content="Duka Ledger">
    <meta name="description" content="Bookkeeping for dukas &#x2014; in WhatsApp.">
    <meta property="og:image" content="/img/share.jpg">
    <link rel="icon" href="/favicon.ico">
    <link rel="apple-touch-icon" href="http://cdn.example.com/touch.png">
  </head></html>`;

  it("reads title, description, image and icon as absolute https URLs", () => {
    const m = parseMeta(html, "https://dukaledger.co.ke/");
    expect(m.title).toBe("Duka Ledger");
    expect(m.description).toBe("Bookkeeping for dukas — in WhatsApp.");
    expect(m.image).toBe("https://dukaledger.co.ke/img/share.jpg");
    expect(m.icon).toBe("https://cdn.example.com/touch.png");
  });

  it("treats a logo share image as the icon, not a cover", () => {
    const m = parseMeta(`<meta property="og:image" content="https://x.com/brand-logo.png">`, "https://x.com");
    expect(m.image).toBeNull();
    expect(m.icon).toBe("https://x.com/brand-logo.png");
  });
});

describe("parseRss", () => {
  const item = (title: string, description: string) =>
    `<item><title><![CDATA[${title}]]></title><link>https://news.example/${encodeURIComponent(title)}</link><description><![CDATA[<p>${description}</p>]]></description><pubDate>Tue, 18 Nov 2026 08:00:00 +0000</pubDate></item>`;
  const xml = `<rss><channel>
    ${item("Nairobi startup launches app for matatu fares", "Riders pay with M-Pesa.")}
    ${item("Lagos fintech raises $5m", "Nigeria expansion.")}
    ${item("Kenya's parliament debates budget", "No product here.")}
  </channel></rss>`;

  it("keeps only Kenyan launches", () => {
    const leads = parseRss(xml, "techcabal");
    expect(leads.map((l) => l.title)).toEqual(["Nairobi startup launches app for matatu fares"]);
    expect(leads[0].summary).toBe("Riders pay with M-Pesa.");
    expect(leads[0].found).toBe("2026-11-18T08:00:00.000Z");
  });
});

describe("toTagline", () => {
  it("keeps the first sentence", () => expect(toTagline("Pay with M-Pesa. Then more.")).toBe("Pay with M-Pesa"));
  it("shortens long text on a word boundary", () => {
    const t = toTagline("word ".repeat(40), 30);
    expect(t.length).toBeLessThanOrEqual(30);
    expect(t.endsWith("…")).toBe(true);
  });
});

describe("imageSize / goodCover", () => {
  it("reads PNG dimensions", () => {
    const png = new Uint8Array(24);
    png.set([0x89, 0x50, 0x4e, 0x47], 0);
    new DataView(png.buffer).setUint32(16, 1200);
    new DataView(png.buffer).setUint32(20, 630);
    expect(imageSize(png)).toEqual({ width: 1200, height: 630 });
  });
  it("accepts wide share images and rejects small or square ones", () => {
    expect(goodCover({ width: 1200, height: 630 })).toBe(true);
    expect(goodCover({ width: 512, height: 512 })).toBe(false);
    expect(goodCover({ width: 400, height: 200 })).toBe(false);
  });
});

describe("ycLeads", () => {
  const c = (over: Partial<YcCompany>): YcCompany => ({
    name: "Sanifu",
    website: "https://sanifu.ai",
    url: "https://www.ycombinator.com/companies/sanifu",
    one_liner: "Automate spreadsheet work",
    batch: "Summer 2022",
    status: "Active",
    all_locations: "Nairobi, Nairobi County, Kenya; Remote",
    ...over,
  });
  it("keeps active, Kenya-based companies with a website", () => {
    const leads = ycLeads([c({}), c({ name: "Gone", status: "Inactive" }), c({ name: "Lagos", all_locations: "Lagos, Nigeria" }), c({ name: "NoSite", website: null })]);
    expect(leads.map((l) => l.title)).toEqual(["Sanifu"]);
    expect(leads[0]).toMatchObject({ source: "ycombinator", homepage: "https://sanifu.ai" });
  });
});

describe("leadToProduct", () => {
  it("turns a GitHub lead into a draft with the repo name, a clean tagline and the repo link", () => {
    const p = leadToProduct({
      title: "jane/pesa-kit",
      url: "https://github.com/jane/pesa-kit",
      homepage: "https://pesakit.dev",
      source: "github",
      summary: "M-Pesa SDK for Node. Works with Daraja. (★ 40, matched \"mpesa\")",
      found: "2026-11-01T00:00:00Z",
    });
    expect(p).toMatchObject({ name: "pesa-kit", tagline: "M-Pesa SDK for Node", website: "https://pesakit.dev", repo: "https://github.com/jane/pesa-kit" });
    expect(p.internal).toMatchObject({ source: "discover", sourceUrl: "https://github.com/jane/pesa-kit", rejected: false });
    expect(p.internal.notes).toMatch(/^Found on GitHub, 2026-11-01\./);
  });

  it("leaves the website empty rather than pointing it at a news story", () => {
    const p = leadToProduct({ title: "Matatu fares app", url: "https://techcabal.com/x", source: "techcabal", summary: "" });
    expect(p).toMatchObject({ website: null, repo: null, tagline: "Matatu fares app" });
  });
});

describe("isKnown", () => {
  const keys = knownKeys([
    { website: "https://www.sanifu.ai", internal: { sourceUrl: "https://www.ycombinator.com/companies/sanifu" } },
    { website: "https://github.com/someone/tool", repo: "https://github.com/someone/tool" },
  ]);
  const lead = (over: Partial<Lead>): Lead => ({ title: "x", url: "https://example.com/new", source: "hackernews", summary: "", ...over });

  it("matches by source link, repo, or product site", () => {
    expect(isKnown(lead({ url: "https://www.ycombinator.com/companies/sanifu" }), keys)).toBe(true);
    expect(isKnown(lead({ url: "https://github.com/someone/tool", source: "github" }), keys)).toBe(true);
    expect(isKnown(lead({ homepage: "https://sanifu.ai/about" }), keys)).toBe(true);
  });

  it("matches the same name posted twice, except for GitHub repos", () => {
    const named = knownKeys([{ name: "BXP – An open standard" }, { name: "mpesa" }]);
    expect(isKnown(lead({ title: "BXP - an open standard", url: "https://news.ycombinator.com/item?id=2" }), named)).toBe(true);
    expect(isKnown(lead({ title: "other/mpesa", url: "https://github.com/other/mpesa", source: "github" }), named)).toBe(false);
  });

  it("does not treat shared hosts like github.com as the same product", () => {
    expect(isKnown(lead({ homepage: "https://github.com/other/thing" }), keys)).toBe(false);
    expect(isKnown(lead({}), keys)).toBe(false);
  });
});

describe("focus filters", () => {
  const lead = (over: Partial<Lead>): Lead => ({
    title: "Example",
    url: "https://example.com/source",
    homepage: "https://example.co.ke",
    source: "hackernews",
    summary: "",
    ...over,
  });

  it("stays in sync with all 12 catalog categories", () => {
    expect(FOCUS_CATEGORIES).toEqual([
      "Fintech",
      "Agritech",
      "Mobility",
      "Health",
      "Commerce",
      "Edtech",
      "Proptech",
      "Media",
      "Dev tools",
      "AI",
      "Productivity",
      "Marketing",
    ]);
  });

  it("flags non-product homepages like Medium, Linktree, Gists and Discourse threads", () => {
    expect(isBadHomepage("https://medium.com/loon/post")).toBe(true);
    expect(isBadHomepage("https://linktr.ee/SwahiLib")).toBe(true);
    expect(isBadHomepage("https://gist.github.com/user/123")).toBe(true);
    expect(isBadHomepage("https://upbookclub.com/t/welcome/7")).toBe(true);
    expect(isBadHomepage("https://www.absabank.co.ke/absa-next/")).toBe(false);
    expect(isBadHomepage(null)).toBe(false);
  });

  it("flags noisy GitHub repos", () => {
    expect(isNoiseRepo("alice/alice")).toBe(true);
    expect(isNoiseRepo("dev/maxxtechxmd")).toBe(true);
    expect(isNoiseRepo("dev/my-portfolio")).toBe(true);
    expect(isNoiseRepo("dev/pesakit")).toBe(false);
  });

  it("classifies all 12 catalog verticals and returns null for off-topic items", () => {
    expect(classifyFocusCategory({ title: "Boya", summary: "Corporate expense cards and spend management" })).toBe("Fintech");
    expect(classifyFocusCategory({ title: "Nash", summary: "All in one finance platform for borderless businesses" })).toBe("Fintech");
    expect(classifyFocusCategory({ title: "Transcribez", summary: "Transcription for Kenyan English and Swahili" })).toBe("AI");
    expect(classifyFocusCategory({ title: "KejaPay", summary: "Property management software for landlords and tenants" })).toBe("Proptech");
    expect(classifyFocusCategory({ title: "Eden Care", summary: "Claims infrastructure for African health insurance" })).toBe("Health");
    expect(classifyFocusCategory({ title: "Yoneda Research", summary: "", tags: ["Healthcare", "Health Tech"] })).toBe("Health");
    expect(classifyFocusCategory({ title: "WorkPay", summary: "Workflow automation and HR platform for teams" })).toBe("Productivity");
    expect(classifyFocusCategory({ title: "mpesa-rust", summary: "A MPESA API sdk in Rust" })).toBe("Dev tools");
    expect(classifyFocusCategory({ title: "MarketForce", summary: "The SuperApp for neighbourhood merchants in Africa" })).toBe("Commerce");
    expect(classifyFocusCategory({ title: "Apollo Agriculture", summary: "Inputs, seeds and advice for smallholder farmers" })).toBe("Agritech");
    expect(classifyFocusCategory({ title: "BuuPass", summary: "Book bus, train and flight tickets across East Africa" })).toBe("Mobility");
    expect(classifyFocusCategory({ title: "Kidato", summary: "Online school for K12 education in Africa", tags: ["Education"] })).toBe("Edtech");
    expect(classifyFocusCategory({ title: "Ushahidi", summary: "Open-source crowdsourcing and crisis mapping, born in Nairobi" })).toBe("Media");
    expect(classifyFocusCategory({ title: "PesaReach", summary: "Bulk SMS and email marketing campaigns for Kenyan brands" })).toBe("Marketing");
    expect(classifyFocusCategory({ title: "BXP – An open standard for atmospheric exposure data", summary: "Air quality sensors" })).toBeNull();
  });

  it("prefers title/tag signal over passing mentions in long body text", () => {
    expect(
      classifyFocusCategory({
        title: "Writing grant applications using AI",
        summary: "For 6 years I ran a digital mental health company in Kenya and struggled with grants.",
      }),
    ).toBe("AI");
  });

  it("filters leads by URL, noise and focus category and attaches the inferred category", () => {
    const { kept, dropped } = filterLeads([
      lead({ title: "Boya", homepage: "https://boyahq.com", summary: "Corporate expense cards" }),
      lead({ title: "Kidato", homepage: "https://kidato.com", summary: "Online school for K12 education in Africa", tags: ["Education"] }),
      lead({ title: "Loon post", homepage: "https://medium.com/loon/kenya", summary: "AI balloons" }),
      lead({ title: "safeboda", source: "github", summary: "Mobile App [Safeboda Interview Solution]" }),
      lead({ title: "Hypercritical", homepage: "https://hypercritical.store", summary: "Beyond now, beyond critical" }),
    ]);

    expect(kept.map((l) => [l.title, l.category])).toEqual([
      ["Boya", "Fintech"],
      ["Kidato", "Edtech"],
    ]);
    expect(dropped.map((d) => [d.lead.title, d.reason])).toEqual([
      ["Loon post", "bad-url"],
      ["safeboda", "noise"],
      ["Hypercritical", "off-category"],
    ]);
  });
});
