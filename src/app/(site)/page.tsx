import Link from "next/link";
import { CATEGORIES } from "../../../mnml.config";
import { cms } from "@/mnml";
import { getCards } from "@/lib/data";
import { ago, isRecent, type Sort } from "@/lib/catalog";
import { Catalog, type CatalogState } from "@/components/catalog";

export const dynamic = "force-dynamic";

type Search = Record<string, string | string[] | undefined>;

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const [cards, settings, sp] = await Promise.all([getCards(), cms.getSingleton("settings"), searchParams]);
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const initial: CatalogState = {
    q: one("q"),
    category: (CATEGORIES as readonly string[]).includes(one("category")) ? one("category") : "all",
    open: one("open") === "1",
    sort: (["top", "new", "name"].includes(one("sort")) ? one("sort") : "top") as Sort,
    view: one("view") === "list" ? "list" : "grid",
  };

  const latest = [...cards].sort((a, b) => b.added.localeCompare(a.added))[0];
  const headline = settings?.headline || "What Kenya is building.";
  const intro =
    settings?.intro ||
    "A hand-picked catalog of apps and products made by developers in Kenya. Find something new, upvote what you love, and submit what you are shipping.";
  const stats = [
    { label: "products", value: cards.length },
    { label: "added this month", value: cards.filter((c) => isRecent(c)).length },
    { label: "take M-Pesa", value: cards.filter((c) => c.mpesa).length },
    { label: "open source", value: cards.filter((c) => c.repo || c.pricing === "Open source").length },
  ];

  return (
    <>
      <div className="pt-3 pb-5 md:pt-6 md:pb-8">
        {latest && (
          <Link
            href={`/p/${latest.slug}`}
            className="mb-5 inline-flex items-center gap-2 rounded-full border bg-card py-1.5 pr-3 pl-2.5 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="size-2 rounded-full bg-brand animate-pulse-ring" />
            Just added <b className="font-medium text-foreground">{latest.name}</b> · {ago(latest.added)}
          </Link>
        )}
        <h1 className="max-w-[16ch] text-[clamp(40px,7vw,72px)] leading-[1.02] font-semibold tracking-[-0.045em] text-balance">
          <Highlight text={headline} word="Kenya" />
        </h1>
        <p className="mt-5 max-w-[58ch] text-lg text-pretty text-muted-foreground">{intro}</p>

        <dl className="mt-8 grid grid-cols-2 gap-x-10 gap-y-4 sm:flex sm:flex-wrap">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse">
              <dt className="text-[13px] text-muted-foreground">{s.label}</dt>
              <dd className="font-mono text-[28px] leading-tight font-medium tracking-tight tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <Catalog cards={cards} categories={CATEGORIES} initial={initial} />
    </>
  );
}

function Highlight({ text, word }: { text: string; word: string }) {
  const i = text.indexOf(word);
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <span className="text-brand">{word}</span>
      {text.slice(i + word.length)}
    </>
  );
}
