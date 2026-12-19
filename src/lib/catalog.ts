// Pure helpers shared by the server and the browser. No database or Next imports here.

export type Card = {
  slug: string;
  name: string;
  tagline: string;
  website: string;
  logo: string | null;
  cover: string | null;
  category: string;
  platforms: string[];
  pricing: string | null;
  city: string;
  launched: string | null;
  mpesa: boolean;
  repo: string | null;
  featured: boolean;
  makers: { slug: string; name: string }[];
  votes: number;
  voted: boolean;
  added: string; // ISO date the entry was created
};

export type Sort = "top" | "new" | "name";

export type Filters = {
  q: string;
  category: string; // "all" or a category
  mpesa?: boolean;
  open: boolean;
};

export function filterCards(cards: Card[], f: Filters): Card[] {
  const needle = f.q.trim().toLowerCase();
  return cards.filter(
    (c) =>
      (f.category === "all" || c.category === f.category) &&
      (!f.mpesa || c.mpesa) &&
      (!f.open || c.pricing === "Open source" || Boolean(c.repo)) &&
      (!needle ||
        [c.name, c.tagline, c.category, c.city, ...c.platforms, ...c.makers.map((m) => m.name)]
          .join(" ")
          .toLowerCase()
          .includes(needle)),
  );
}

/** Pinned products for the homepage spotlight (votes, then name). */
export function featuredCards(cards: Card[]): Card[] {
  return cards.filter((c) => c.featured).sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name));
}

/** Featured first for "top"; ties broken by name so the order is stable. */
export function sortCards(cards: Card[], sort: Sort): Card[] {
  const byName = (a: Card, b: Card) => a.name.localeCompare(b.name);
  const newest = (c: Card) => c.launched ?? c.added.slice(0, 10);
  return [...cards].sort((a, b) => {
    if (sort === "name") return byName(a, b);
    if (sort === "new") return newest(b).localeCompare(newest(a)) || byName(a, b);
    return Number(b.featured) - Number(a.featured) || b.votes - a.votes || byName(a, b);
  });
}

/**
 * Groups already-sorted cards by category for homepage shelves: fullest categories first,
 * breaking ties by the catalog's configured category order. Empty categories are omitted.
 */
export function groupByCategory(cards: Card[], categories: readonly string[]): { category: string; cards: Card[] }[] {
  const buckets = new Map<string, Card[]>();
  for (const c of cards) {
    const list = buckets.get(c.category);
    if (list) list.push(c);
    else buckets.set(c.category, [c]);
  }
  const order = new Map(categories.map((c, i) => [c, i]));
  return [...buckets.entries()]
    .map(([category, items]) => ({ category, cards: items }))
    .sort((a, b) => b.cards.length - a.cards.length || (order.get(a.category) ?? 999) - (order.get(b.category) ?? 999));
}

export const MIN_SHELF_SIZE = 4;

/** Splits category groups into full horizontal shelves (>= min) and a combined tail for smaller categories. */
export function splitShelves(
  groups: { category: string; cards: Card[] }[],
  min = MIN_SHELF_SIZE,
): { shelves: { category: string; cards: Card[] }[]; rest: Card[]; restCategories: string[] } {
  const shelves: { category: string; cards: Card[] }[] = [];
  const rest: Card[] = [];
  const restCategories: string[] = [];
  for (const g of groups) {
    if (g.cards.length >= min) shelves.push(g);
    else {
      rest.push(...g.cards);
      restCategories.push(g.category);
    }
  }
  return { shelves, rest, restCategories };
}

export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** A site icon from the product's own domain, via Google's favicon service. */
export function faviconFor(url: string): string {
  return `https://www.google.com/s2/favicons?sz=128&domain=${encodeURIComponent(hostname(url))}`;
}

/** A stable hue per product, used for the cover placeholder when there is no image. */
export function hueFor(slug: string): number {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 360;
}

const DAY = 86_400_000;

/** "3d ago", "5mo ago", "2y ago". */
export function ago(iso: string, now = Date.now()): string {
  const days = Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY));
  if (days < 1) return "today";
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export function isRecent(c: Card, days = 31, now = Date.now()): boolean {
  const d = c.launched ?? c.added;
  return now - new Date(d).getTime() <= days * DAY;
}
