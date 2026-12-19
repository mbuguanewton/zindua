import { describe, expect, it } from "vite-plus/test";
import {
  ago,
  featuredCards,
  filterCards,
  groupByCategory,
  hostname,
  hueFor,
  sortCards,
  splitShelves,
  type Card,
} from "../src/lib/catalog";

const card = (over: Partial<Card>): Card => ({
  slug: "x",
  name: "X",
  tagline: "",
  website: "https://x.co.ke",
  logo: null,
  cover: null,
  category: "Fintech",
  platforms: [],
  pricing: null,
  city: "Nairobi",
  launched: null,
  mpesa: false,
  repo: null,
  featured: false,
  makers: [],
  votes: 0,
  voted: false,
  added: "2026-01-01T00:00:00.000Z",
  ...over,
});

const cards = [
  card({ slug: "a", name: "Alpha", votes: 3, mpesa: true, city: "Kisumu", added: "2026-03-01T00:00:00Z" }),
  card({ slug: "b", name: "Beta", votes: 9, category: "Health", repo: "https://github.com/b/b" }),
  card({ slug: "c", name: "Gamma", votes: 1, featured: true, makers: [{ slug: "wanjiru", name: "Wanjiru K" }], launched: "2026-06-01" }),
];
const none = { q: "", category: "all", mpesa: false, open: false };

describe("filterCards", () => {
  it("returns everything with no filters", () => expect(filterCards(cards, none)).toHaveLength(3));
  it("filters by category, M-Pesa and open source", () => {
    expect(filterCards(cards, { ...none, category: "Health" }).map((c) => c.slug)).toEqual(["b"]);
    expect(filterCards(cards, { ...none, mpesa: true }).map((c) => c.slug)).toEqual(["a"]);
    expect(filterCards(cards, { ...none, open: true }).map((c) => c.slug)).toEqual(["b"]);
  });
  it("searches names, towns and makers, ignoring case", () => {
    expect(filterCards(cards, { ...none, q: "kisumu" }).map((c) => c.slug)).toEqual(["a"]);
    expect(filterCards(cards, { ...none, q: "WANJIRU" }).map((c) => c.slug)).toEqual(["c"]);
  });
});

describe("featuredCards", () => {
  it("returns only featured, ordered by votes then name", () => {
    const pin = [
      card({ slug: "f1", featured: true, votes: 2, name: "Bravo" }),
      card({ slug: "f2", featured: true, votes: 9, name: "Alpha" }),
      card({ slug: "n1", featured: false, votes: 99 }),
    ];
    expect(featuredCards(pin).map((c) => c.slug)).toEqual(["f2", "f1"]);
  });
});

describe("sortCards", () => {
  it("puts featured first, then most votes", () => expect(sortCards(cards, "top").map((c) => c.slug)).toEqual(["c", "b", "a"]));
  it("sorts newest by launch date, falling back to when it was added", () =>
    expect(sortCards(cards, "new").map((c) => c.slug)).toEqual(["c", "a", "b"]));
  it("sorts by name", () => expect(sortCards(cards, "name").map((c) => c.name)).toEqual(["Alpha", "Beta", "Gamma"]));
  it("does not mutate its input", () => {
    const before = cards.map((c) => c.slug);
    sortCards(cards, "name");
    expect(cards.map((c) => c.slug)).toEqual(before);
  });
});

describe("groupByCategory", () => {
  it("groups cards with fullest categories first, breaking ties by configured order", () => {
    const groups = groupByCategory(cards, ["Health", "Fintech", "AI"]);
    expect(groups.map((g) => [g.category, g.cards.map((c) => c.slug)])).toEqual([
      ["Fintech", ["a", "c"]],
      ["Health", ["b"]],
    ]);
  });

  it("omits empty categories and preserves card order within each group", () => {
    const equal = [card({ slug: "h1", category: "Health" }), card({ slug: "f1", category: "Fintech" })];
    expect(groupByCategory(equal, ["Fintech", "Agritech", "Health"]).map((g) => g.category)).toEqual(["Fintech", "Health"]);
  });

  it("splits out categories with fewer than 4 products into a single combined tail", () => {
    const sample = [
      card({ slug: "f1", category: "Fintech" }),
      card({ slug: "f2", category: "Fintech" }),
      card({ slug: "f3", category: "Fintech" }),
      card({ slug: "f4", category: "Fintech" }),
      card({ slug: "h1", category: "Health" }),
      card({ slug: "h2", category: "Health" }),
      card({ slug: "a1", category: "AI" }),
    ];
    const { shelves, rest, restCategories } = splitShelves(groupByCategory(sample, ["Fintech", "Health", "AI"]));
    expect(shelves.map((s) => s.category)).toEqual(["Fintech"]);
    expect(rest.map((c) => c.slug)).toEqual(["h1", "h2", "a1"]);
    expect(restCategories).toEqual(["Health", "AI"]);
  });
});

describe("helpers", () => {
  it("strips www from hostnames", () => expect(hostname("https://www.m-kopa.com/about")).toBe("m-kopa.com"));
  it("gives each slug a stable hue", () => {
    expect(hueFor("duka")).toBe(hueFor("duka"));
    expect(hueFor("duka")).toBeGreaterThanOrEqual(0);
    expect(hueFor("duka")).toBeLessThan(360);
  });
  it("formats relative ages", () => {
    const now = Date.parse("2026-11-20T00:00:00Z");
    expect(ago("2026-11-17T00:00:00Z", now)).toBe("3d ago");
    expect(ago("2026-05-20T00:00:00Z", now)).toBe("6mo ago");
    expect(ago("2024-11-01T00:00:00Z", now)).toBe("2y ago");
  });
});
