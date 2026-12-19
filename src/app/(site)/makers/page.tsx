import type { Metadata } from "next";
import Link from "next/link";
import { cms } from "@/mnml";
import { Logo } from "@/components/product-visuals";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Makers" };

export default async function MakersPage() {
  const [makers, products] = await Promise.all([cms.listEntries("makers", { orderBy: "name" }), cms.listEntries("products")]);
  const built = (slug: string) => products.filter((p) => p.entry.makers.includes(slug));

  return (
    <>
      <div className="pt-3 pb-8 md:pt-6">
        <h1 className="text-[clamp(36px,6vw,56px)] leading-[1.05] font-semibold tracking-[-0.04em]">The makers</h1>
        <p className="mt-4 max-w-[56ch] text-lg text-muted-foreground">
          Founders, engineers and designers shipping software from Kenya.
        </p>
      </div>

      {makers.length === 0 ? (
        <p className="rounded-2xl border border-dashed px-6 py-16 text-center text-muted-foreground">No makers listed yet.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {makers.map(({ slug, entry: m }) => {
            const own = built(slug);
            return (
              <li key={slug}>
                <Link
                  href={`/makers/${slug}`}
                  className="flex h-full items-start gap-4 rounded-2xl border bg-card p-5 transition-colors hover:bg-muted"
                >
                  <Logo src={m.photo?.url ?? null} name={m.name} slug={slug} className="size-12 rounded-full text-lg" />
                  <div className="min-w-0">
                    <p className="font-semibold tracking-[-0.01em]">{m.name}</p>
                    <p className="text-[13px] text-muted-foreground">{[m.role, m.city].filter(Boolean).join(" · ")}</p>
                    {own.length > 0 && (
                      <p className="mt-2 truncate text-[13px] text-muted-foreground">
                        Building <span className="text-foreground">{own.map((p) => p.entry.name).join(", ")}</span>
                      </p>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
