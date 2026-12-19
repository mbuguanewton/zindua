import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { cms } from "@/mnml";
import { getCards } from "@/lib/data";
import { Logo } from "@/components/product-visuals";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = await cms.getEntry("makers", (await params).slug);
  return m ? { title: m.name, description: m.bio || m.role } : {};
}

export default async function MakerPage({ params }: Props) {
  const { slug } = await params;
  const m = await cms.getEntry("makers", slug);
  if (!m) notFound();
  const products = (await getCards()).filter((c) => c.makers.some((x) => x.slug === slug));
  const links = [
    [m.website, "Website"],
    [m.github, "GitHub"],
    [m.x, "X"],
    [m.linkedin, "LinkedIn"],
  ].filter(([href]) => href);

  return (
    <div className="pt-2">
      <Link href="/makers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <HugeiconsIcon icon={ArrowLeft01Icon} size={16} /> All makers
      </Link>
      <header className="mt-6 flex items-center gap-5">
        <Logo src={m.photo?.url ?? null} name={m.name} slug={slug} className="size-20 rounded-full text-3xl" />
        <div>
          <h1 className="text-[clamp(30px,4.5vw,44px)] leading-tight font-semibold tracking-[-0.035em]">{m.name}</h1>
          <p className="text-muted-foreground">{[m.role, m.city].filter(Boolean).join(" · ")}</p>
        </div>
      </header>
      {m.bio && <p className="mt-6 max-w-[64ch] text-[16px] leading-relaxed">{m.bio}</p>}
      {links.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {links.map(([href, label]) => (
            <a
              key={label}
              href={href!}
              target="_blank"
              rel="noopener"
              className="inline-flex h-8 items-center rounded-[9px] border bg-card px-3 text-[13px] text-muted-foreground hover:text-foreground"
            >
              {label} ↗
            </a>
          ))}
        </div>
      )}
      {products.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase">Products</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((c) => (
              <li key={c.slug}>
                <Link href={`/p/${c.slug}`} className="flex items-center gap-3 rounded-2xl border bg-card p-4 hover:bg-muted">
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
    </div>
  );
}
