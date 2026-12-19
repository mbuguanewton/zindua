// Finds candidate Kenyan products and saves them as draft products (Found via: discover) for a person to
// review: publish the good ones, tick Rejected on the rest.
// Sources are public feeds and APIs only (no scraping behind logins, no app-store scraping):
//   - TechCabal and TechMoran RSS: news posts about Kenyan launches
//   - Hacker News (Algolia API): "Show HN" posts mentioning Kenya / Nairobi
//   - Y Combinator: active companies located in Kenya, from the yc-oss mirror of ycombinator.com/companies
//     (YC's own page has no public API; https://github.com/yc-oss/api republishes it daily as JSON)
//   - GitHub API: popular repos with a live homepage by developers who list Kenya as their location,
//     plus M-Pesa / Kenya-tagged repos. Set GITHUB_TOKEN for higher rate limits.
// Anything already in Products (published, draft or rejected) is skipped, so run it as often as you like.
//   node scripts/discover.ts [--only=rss,hn,yc,github]
import { UA, addDrafts, close, sleep } from "./lib.ts";
import { KENYA, filterLeads, isNoiseRepo, parseRss, strip, ycLeads, type Lead, type YcCompany } from "./parse.ts";

const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
const want = (s: string) => !only || only.includes(s);

async function json<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, ...headers }, signal: AbortSignal.timeout(20_000) });
    if (!res.ok) {
      console.warn(`  ${res.status} from ${new URL(url).host}${res.status === 403 ? " (rate limited? set GITHUB_TOKEN)" : ""}`);
      return null;
    }
    return (await res.json()) as T;
  } catch (e) {
    console.warn(`  failed: ${url} (${(e as Error).message})`);
    return null;
  }
}

async function fromRss(): Promise<Lead[]> {
  const feeds: [string, Lead["source"]][] = [
    ["https://techcabal.com/feed/", "techcabal"],
    ["https://techmoran.com/feed/", "techmoran"],
  ];
  const leads: Lead[] = [];
  for (const [url, source] of feeds) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20_000) });
      if (res.ok) leads.push(...parseRss(await res.text(), source));
      else console.warn(`  ${res.status} from ${url}`);
    } catch (e) {
      console.warn(`  failed: ${url} (${(e as Error).message})`);
    }
  }
  return leads;
}

async function fromHackerNews(): Promise<Lead[]> {
  type Hit = { title: string; url: string | null; objectID: string; created_at: string; story_text: string | null };
  const leads = new Map<string, Lead>();
  for (const q of ["kenya", "nairobi", "kenyan", "mpesa"]) {
    const r = await json<{ hits: Hit[] }>(`https://hn.algolia.com/api/v1/search?tags=show_hn&query=${q}&hitsPerPage=50`);
    for (const h of r?.hits ?? []) {
      const text = `${h.title} ${h.story_text ?? ""}`;
      if (!KENYA.test(text)) continue;
      leads.set(h.objectID, {
        title: h.title.replace(/^Show HN:\s*/i, ""),
        url: `https://news.ycombinator.com/item?id=${h.objectID}`,
        homepage: h.url,
        source: "hackernews",
        summary: strip(h.story_text ?? "").slice(0, 400),
        found: h.created_at,
      });
    }
  }
  return [...leads.values()];
}

async function fromGitHub(): Promise<Lead[]> {
  type Repo = {
    full_name: string;
    html_url: string;
    homepage: string | null;
    description: string | null;
    topics?: string[];
    stargazers_count: number;
    fork: boolean;
    archived: boolean;
    pushed_at: string;
  };
  const token = process.env.GITHUB_TOKEN;
  const h: Record<string, string> = { accept: "application/vnd.github+json", ...(token ? { authorization: `Bearer ${token}` } : {}) };
  const yearAgo = Date.now() - 365 * 86_400_000;
  const keep = (r: Repo, minStars: number) =>
    !r.fork &&
    Boolean(r.description) &&
    !isNoiseRepo(r.full_name) &&
    !r.archived &&
    r.stargazers_count >= minStars &&
    new Date(r.pushed_at).getTime() > yearAgo &&
    Boolean(r.homepage?.startsWith("http")) &&
    !/github\.io\/?$|\.github\.io\/[^/]*$/.test(r.homepage ?? ""); // personal pages are rarely products
  const toLead = (r: Repo, why: string): Lead => ({
    title: r.full_name,
    url: r.html_url,
    homepage: r.homepage,
    source: "github",
    summary: `${r.description ?? ""} (★ ${r.stargazers_count}, ${why})`.trim(),
    found: r.pushed_at,
    ...(r.topics?.length ? { tags: r.topics } : {}),
  });

  const leads = new Map<string, Lead>();

  // 1. Repos about M-Pesa / Kenya, sorted by stars.
  for (const q of ["mpesa", "topic:kenya", "daraja safaricom"]) {
    const r = await json<{ items: Repo[] }>(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(`${q} stars:>=15`)}&sort=stars&per_page=50`,
      h,
    );
    for (const repo of r?.items ?? []) if (keep(repo, 15)) leads.set(repo.full_name, toLead(repo, `matched "${q}"`));
    await sleep(token ? 500 : 6_000);
  }

  // 2. The most-followed developers in Kenya, and their repos that have a live homepage.
  const users = await json<{ items: { login: string }[] }>(
    "https://api.github.com/search/users?q=location:kenya+type:user&sort=followers&per_page=100",
    h,
  );
  const logins = (users?.items ?? []).slice(0, token ? 100 : 25).map((u) => u.login);
  for (const login of logins) {
    const repos = await json<Repo[]>(`https://api.github.com/users/${login}/repos?sort=pushed&per_page=30&type=owner`, h);
    for (const repo of repos ?? []) if (keep(repo, 10)) leads.set(repo.full_name, toLead(repo, `by @${login}, Kenya`));
    if (!token) await sleep(1_000);
  }
  return [...leads.values()];
}

const all: Lead[] = [];
if (want("rss")) {
  console.log("RSS (TechCabal, TechMoran)…");
  all.push(...(await fromRss()));
}
if (want("hn")) {
  console.log("Hacker News…");
  all.push(...(await fromHackerNews()));
}
if (want("yc")) {
  console.log("Y Combinator…");
  all.push(...ycLeads((await json<YcCompany[]>("https://yc-oss.github.io/api/companies/all.json")) ?? []));
}
if (want("github")) {
  console.log(`GitHub${process.env.GITHUB_TOKEN ? "" : " (no GITHUB_TOKEN: smaller, slower run)"}…`);
  all.push(...(await fromGitHub()));
}

const { kept, dropped } = filterLeads(all);
const counts = dropped.reduce<Record<string, number>>((acc, d) => ((acc[d.reason] = (acc[d.reason] ?? 0) + 1), acc), {});
const summary = Object.entries(counts)
  .map(([k, n]) => `${n} ${k}`)
  .join(", ");

const added = await addDrafts(kept);
for (const { slug, lead } of added) console.log(`  + [${lead.source} · ${lead.category}] ${lead.title} → ${slug}`);
console.log(
  `\n${all.length} candidates → ${kept.length} in focus${dropped.length ? ` (${dropped.length} filtered out: ${summary})` : ""}, ${added.length} new drafts. Review them under Products in /admin (Found via: discover).`,
);
if (added.length) console.log("Run `npm run enrich` to fill their logos, covers and descriptions.");
await close();
