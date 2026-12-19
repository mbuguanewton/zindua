import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { cms } from "@/mnml";
import { getCards, getProduct } from "@/lib/data";
import { hostname, sortCards } from "@/lib/catalog";
import { Logo } from "@/components/product-visuals";
import { ScreenshotCarousel } from "@/components/screenshot-carousel";
import { VoteButton } from "@/components/vote-button";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await cms.getEntry("products", (await params).slug);
  if (!p) return {};
  const image = p.cover?.url ?? p.screenshots[0]?.image?.url;
  return { title: p.name, description: p.tagline, openGraph: image ? { images: [image] } : undefined };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const found = await getProduct(slug);
  if (!found) notFound();
  const { entry: p, card } = found;

  const shots = [p.cover?.url, ...p.screenshots.map((s) => s.image?.url)].filter((u): u is string => Boolean(u));
  const makers = p.makers.length ? await cms.getEntries("makers", p.makers) : [];
  const related = sortCards(
    (await getCards()).filter((c) => c.category === card.category && c.slug !== slug),
    "top",
  ).slice(0, 4);

  const facts: [string, React.ReactNode][] = [
    ["Category", card.category],
    ["Platforms", card.platforms.join(", ")],
    ["Pricing", card.pricing],
    ["City", card.city],
    ["Launched", p.launched ? new Date(p.launched).toLocaleDateString("en-KE", { month: "short", year: "numeric" }) : null],
    ["M-Pesa", p.mpesa ? "Accepted" : null],
  ];

  return (
    <article className="pt-2">
      <Link href="/" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <HugeiconsIcon icon={ArrowLeft01Icon} size={16} /> All products
      </Link>

      <header className="mt-6 flex flex-wrap items-start gap-5">
        <Logo src={card.logo} name={card.name} slug={slug} className="size-16 text-2xl md:size-20" />
        <div className="min-w-0 flex-1">
          <h1 className="text-[clamp(30px,4.5vw,44px)] leading-tight font-semibold tracking-[-0.035em]">{p.name}</h1>
          <p className="mt-1 max-w-[60ch] text-lg text-muted-foreground">{p.tagline}</p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <VoteButton slug={slug} votes={card.votes} voted={card.voted} size="lg" />
          <a
            href={p.website ?? "#"}
            target="_blank"
            rel="noopener"
            className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-foreground px-5 font-medium text-background transition-opacity hover:opacity-85 sm:flex-none"
          >
            Visit {hostname(p.website ?? "")} ↗
          </a>
        </div>
      </header>

      <ScreenshotCarousel shots={shots} name={p.name} slug={slug} logo={card.logo} />

      <div className="mt-10 grid gap-10 md:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {p.description ? (
            <div className="max-w-[68ch] space-y-4 text-[16px] leading-relaxed whitespace-pre-line text-pretty">{p.description}</div>
          ) : (
            <p className="text-muted-foreground">No description yet.</p>
          )}

          {makers.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-3 text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase">Made by</h2>
              <ul className="flex flex-wrap gap-3">
                {makers.map(({ slug: m, entry }) => (
                  <li key={m}>
                    <Link
                      href={`/makers/${m}`}
                      className="flex items-center gap-3 rounded-xl border bg-card py-2 pr-4 pl-2 transition-colors hover:bg-muted"
                    >
                      <Logo src={entry.photo?.url ?? null} name={entry.name} slug={m} className="size-9 rounded-full" />
                      <span>
                        <span className="block text-sm font-medium">{entry.name}</span>
                        {entry.role && <span className="block text-xs text-muted-foreground">{entry.role}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside>
          <dl className="divide-y border-y text-sm">
            {facts
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {[
              [p.repo, "Source code"],
              [p.playStore, "Google Play"],
              [p.appStore, "App Store"],
            ]
              .filter(([href]) => href)
              .map(([href, label]) => (
                <a
                  key={label}
                  href={href!}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex h-8 items-center rounded-[9px] border bg-card px-3 text-[13px] text-muted-foreground transition-colors hover:text-foreground"
                >
                  {label} ↗
                </a>
              ))}
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-4 text-[22px] font-semibold tracking-tight">More in {card.category}</h2>
          <ul className="grid gap-x-6 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((c) => (
              <li key={c.slug}>
                <Link href={`/p/${c.slug}`} className="group flex items-center gap-3 rounded-xl p-2 -m-2 transition-colors hover:bg-muted">
                  <Logo src={c.logo} name={c.name} slug={c.slug} className="size-11 text-base" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="block truncate text-[13px] text-muted-foreground">{c.tagline}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
