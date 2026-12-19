"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  GridViewIcon,
  LeftToRightListBulletIcon,
  Search01Icon,
  StarAward01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import {
  featuredCards,
  filterCards,
  groupByCategory,
  hostname,
  sortCards,
  splitShelves,
  type Card,
  type Sort,
} from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { Cover, Logo, ShotImage } from "@/components/product-visuals";
import { VoteButton } from "@/components/vote-button";

export type CatalogState = { q: string; category: string; open: boolean; sort: Sort; view: "grid" | "list" };

const SORTS: { value: Sort; label: string }[] = [
  { value: "top", label: "Top" },
  { value: "new", label: "New" },
  { value: "name", label: "A–Z" },
];

const DESKTOP_VISIBLE_CATEGORIES = 6;

export function Catalog({ cards, categories, initial }: { cards: Card[]; categories: readonly string[]; initial: CatalogState }) {
  const [s, setS] = useState(initial);
  const set = (patch: Partial<CatalogState>) => setS((prev) => ({ ...prev, ...patch }));

  // Mirror the filters in the URL so a filtered view can be shared, without a server round trip.
  useEffect(() => {
    const p = new URLSearchParams();
    if (s.q) p.set("q", s.q);
    if (s.category !== "all") p.set("category", s.category);
    if (s.open) p.set("open", "1");
    if (s.sort !== "top") p.set("sort", s.sort);
    if (s.view !== "grid") p.set("view", s.view);
    const qs = p.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [s]);

  const shown = useMemo(() => sortCards(filterCards(cards, s), s.sort), [cards, s]);
  const withoutCategory = useMemo(() => filterCards(cards, { ...s, category: "all" }), [cards, s]);
  const countIn = useCallback((c: string) => withoutCategory.filter((x) => x.category === c).length, [withoutCategory]);

  // Order used categories by total catalog volume (tie-break by configured order) so the most active stay first.
  const usedCategories = useMemo(() => {
    const totals = new Map<string, number>();
    for (const c of cards) totals.set(c.category, (totals.get(c.category) ?? 0) + 1);
    const order = new Map(categories.map((c, i) => [c, i]));
    return categories
      .filter((c) => (totals.get(c) ?? 0) > 0)
      .sort((a, b) => (totals.get(b) ?? 0) - (totals.get(a) ?? 0) || (order.get(a) ?? 999) - (order.get(b) ?? 999));
  }, [cards, categories]);

  const primaryCategories = usedCategories.slice(0, DESKTOP_VISIBLE_CATEGORIES);
  const overflowCategories = usedCategories.slice(DESKTOP_VISIBLE_CATEGORIES);

  const grouped = s.category === "all" && !s.q.trim();
  const featured = useMemo(() => (grouped ? featuredCards(shown) : []), [grouped, shown]);
  const forShelves = useMemo(() => {
    if (!featured.length) return shown;
    const skip = new Set(featured.map((c) => c.slug));
    return shown.filter((c) => !skip.has(c.slug));
  }, [shown, featured]);
  const { shelves, rest } = useMemo(() => {
    if (!grouped) return { shelves: [], rest: [] as Card[] };
    const split = splitShelves(groupByCategory(forShelves, categories));
    return { shelves: split.shelves, rest: sortCards(split.rest, s.sort) };
  }, [grouped, forShelves, categories, s.sort]);

  const allCategoryOptions = useMemo(
    () => [
      { value: "all", label: "All categories", count: withoutCategory.length },
      ...usedCategories.map((c) => ({ value: c, label: c, count: countIn(c) })),
    ],
    [usedCategories, withoutCategory.length, countIn],
  );

  const overflowOptions = useMemo(
    () => overflowCategories.map((c) => ({ value: c, label: c, count: countIn(c) })),
    [overflowCategories, countIn],
  );

  const selectedOverflow = overflowOptions.find((o) => o.value === s.category);

  return (
    <section className="pt-4 pb-6">
      <div className="mb-6 flex flex-col gap-2.5" role="group" aria-label="Filters">
        {/* Top bar: Search + desktop controls */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-[1_1_240px]">
            <HugeiconsIcon
              icon={Search01Icon}
              size={16}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <input
              suppressHydrationWarning // browser extensions (e.g. Shark) inject attributes before hydration
              type="search"
              value={s.q}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Search products, makers, towns"
              aria-label="Search"
              className="h-9 w-full rounded-[10px] border border-input bg-card pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
            />
          </label>

          {/* Desktop-only inline controls */}
          <div className="hidden items-center gap-2 md:flex">
            <Toggle on={s.open} onClick={() => set({ open: !s.open })}>
              Open source
            </Toggle>
            <Segmented
              label="Sort"
              value={s.sort}
              onChange={(sort) => set({ sort })}
              options={SORTS.map((o) => ({ ...o, content: o.label }))}
            />
            <Segmented
              label="Layout"
              value={s.view}
              onChange={(view) => set({ view })}
              options={[
                { value: "grid", label: "Grid", content: <HugeiconsIcon icon={GridViewIcon} size={15} /> },
                { value: "list", label: "List", content: <HugeiconsIcon icon={LeftToRightListBulletIcon} size={15} /> },
              ]}
            />
          </div>
        </div>

        {/* Mobile: Category dropdown (selected shown in trigger) + compact controls — zero horizontal overflow */}
        <div className="flex flex-col gap-2 md:hidden">
          <div className="flex items-center gap-2">
            <CategoryDropdown
              label="Category"
              value={s.category}
              options={allCategoryOptions}
              onChange={(category) => set({ category })}
              triggerLabel={s.category === "all" ? "All categories" : s.category}
              triggerCount={s.category === "all" ? withoutCategory.length : countIn(s.category)}
              active={s.category !== "all"}
              className="min-w-0 flex-1"
              fullWidthMenu
            />
            <Segmented
              label="Layout"
              value={s.view}
              onChange={(view) => set({ view })}
              options={[
                { value: "grid", label: "Grid", content: <HugeiconsIcon icon={GridViewIcon} size={15} /> },
                { value: "list", label: "List", content: <HugeiconsIcon icon={LeftToRightListBulletIcon} size={15} /> },
              ]}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Segmented
              label="Sort"
              value={s.sort}
              onChange={(sort) => set({ sort })}
              options={SORTS.map((o) => ({ ...o, content: o.label }))}
            />
            <Toggle on={s.open} onClick={() => set({ open: !s.open })}>
              Open source
            </Toggle>
          </div>
        </div>

        {/* Desktop: single clean line of top category pills + "More" dropdown so growing categories never overflow */}
        <div className="hidden flex-wrap items-center gap-1.5 md:flex" role="radiogroup" aria-label="Category">
          <CategoryPill
            label="All"
            count={withoutCategory.length}
            active={s.category === "all"}
            onClick={() => set({ category: "all" })}
          />
          {primaryCategories.map((c) => (
            <CategoryPill
              key={c}
              label={c}
              count={countIn(c)}
              active={s.category === c}
              onClick={() => set({ category: c })}
            />
          ))}
          {overflowOptions.length > 0 && (
            <CategoryDropdown
              label="More categories"
              value={s.category}
              options={overflowOptions}
              onChange={(category) => set({ category })}
              triggerLabel={selectedOverflow ? selectedOverflow.label : "More"}
              triggerCount={selectedOverflow ? selectedOverflow.count : overflowOptions.length}
              triggerPrefix={selectedOverflow ? undefined : "+"}
              active={Boolean(selectedOverflow)}
              compact
            />
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
          <p className="font-medium">Nothing matches those filters.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Know a Kenyan product that fits?{" "}
            <Link href="/submit" className="text-foreground underline underline-offset-2">
              Submit it
            </Link>
            .
          </p>
        </div>
      ) : grouped && (featured.length > 0 || shelves.length > 0 || rest.length > 0) ? (
        <div className="space-y-12">
          {featured.length > 0 && <FeaturedSection cards={featured} />}
          {shelves.map(({ category, cards: items }) =>
            s.view === "grid" ? (
              <CategoryShelf key={category} category={category} cards={items} onSelect={() => set({ category })} />
            ) : (
              <section key={category} aria-labelledby={`cat-${category}`}>
                <ShelfHeader id={`cat-${category}`} category={category} count={items.length} onSelect={() => set({ category })} />
                <List cards={items} hideCategory />
              </section>
            ),
          )}
          {rest.length > 0 && (
            <section aria-labelledby="shelf-more">
              <div className="mb-4 flex items-baseline gap-2.5">
                <h2 id="shelf-more" className="text-lg font-semibold tracking-[-0.02em]">
                  More categories
                </h2>
                <span className="font-mono text-xs text-muted-foreground">{rest.length}</span>
              </div>
              {s.view === "grid" ? (
                <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {rest.map((c) => (
                    <li key={c.slug}>
                      <Shot c={c} />
                    </li>
                  ))}
                </ul>
              ) : (
                <List cards={rest} />
              )}
            </section>
          )}
        </div>
      ) : s.view === "grid" ? (
        <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((c) => (
            <li key={c.slug}>
              <Shot c={c} />
            </li>
          ))}
        </ul>
      ) : (
        <List cards={shown} />
      )}
    </section>
  );
}

function CategoryPill({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors",
        active
          ? "border-foreground bg-foreground font-medium text-background"
          : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
      )}
    >
      <span>{label}</span>
      <span className={cn("font-mono text-[11px]", active ? "text-background/70" : "text-faint")}>{count}</span>
    </button>
  );
}

type DropdownOption = { value: string; label: string; count: number };

function CategoryDropdown({
  label,
  value,
  options,
  onChange,
  triggerLabel,
  triggerCount,
  triggerPrefix,
  active,
  compact,
  fullWidthMenu,
  className,
}: {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  triggerLabel: string;
  triggerCount: number;
  triggerPrefix?: string;
  active?: boolean;
  compact?: boolean;
  fullWidthMenu?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "inline-flex items-center justify-between gap-2 whitespace-nowrap transition-colors",
          compact
            ? cn(
                "h-8 rounded-full border px-3 text-[13px]",
                active
                  ? "border-foreground bg-foreground font-medium text-background"
                  : "border-border bg-card text-muted-foreground hover:border-input hover:text-foreground",
              )
            : cn(
                "h-9 w-full rounded-[10px] border border-input bg-card px-3 text-sm text-foreground hover:bg-muted/60",
                active && "border-brand/40 bg-brand-soft/60",
              ),
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate font-medium">{triggerLabel}</span>
          <span className={cn("font-mono text-[11px]", compact && active ? "text-background/70" : "text-muted-foreground")}>
            {triggerPrefix}
            {triggerCount}
          </span>
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={14}
          className={cn(
            "shrink-0 transition-transform duration-150",
            open && "rotate-180",
            compact && active ? "text-background/80" : "text-muted-foreground",
          )}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className={cn(
            "absolute z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-input bg-card p-1 shadow-lg shadow-black/10 dark:shadow-black/40",
            fullWidthMenu ? "inset-x-0" : "left-0 min-w-[210px]",
          )}
        >
          {options.map((o) => {
            const selected = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                    selected ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    o.count === 0 && !selected && "opacity-50",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex w-3.5 shrink-0 items-center justify-center">
                      {selected && <HugeiconsIcon icon={Tick02Icon} size={14} className="text-brand" />}
                    </span>
                    <span className="truncate">{o.label}</span>
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">{o.count}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const FEATURED_CAP = 5;

/** Homepage spotlight: pinned products in a branded band above category shelves. */
function FeaturedSection({ cards }: { cards: Card[] }) {
  const items = cards.slice(0, FEATURED_CAP);
  const [lead, ...side] = items;
  const stacked = side.length >= 2;

  return (
    <section aria-labelledby="featured-heading" className="relative overflow-hidden rounded-3xl border border-brand/25 bg-gradient-to-br from-brand-soft via-card to-card p-4 shadow-sm shadow-brand/5 md:p-7">
      <div className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-brand/15 blur-3xl dark:bg-brand/10" />
      <div className="pointer-events-none absolute -bottom-24 left-1/4 h-40 w-40 rounded-full bg-brand/10 blur-3xl" />
      <div className="relative">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-6">
          <div className="min-w-0">
            <p className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.12em] text-brand uppercase">
              <HugeiconsIcon icon={StarAward01Icon} size={15} />
              Picked by Zindua
            </p>
            <h2 id="featured-heading" className="text-[clamp(1.35rem,2.5vw,1.75rem)] font-semibold tracking-[-0.03em]">
              Featured
            </h2>
            <p className="mt-1 max-w-[42ch] text-sm text-muted-foreground">
              Standout Kenyan products we pin for discovery — not pay-to-play, just worth your time.
            </p>
          </div>
          <span className="font-mono text-xs text-muted-foreground">{items.length}</span>
        </div>

        {stacked ? (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:gap-5">
            <FeaturedSpotlight c={lead} large />
            <div className="flex flex-col gap-3 md:gap-4">
              {side.map((c) => (
                <FeaturedCompact key={c.slug} c={c} />
              ))}
            </div>
          </div>
        ) : items.length >= 2 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {items.map((c) => (
              <FeaturedSpotlight key={c.slug} c={c} />
            ))}
          </div>
        ) : lead ? (
          <FeaturedSpotlight c={lead} large />
        ) : null}
      </div>
    </section>
  );
}

function FeaturedSpotlight({ c, large }: { c: Card; large?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col">
      <Link href={`/p/${c.slug}`} className="block min-h-0 flex-1 outline-none" aria-label={`${c.name}: ${c.tagline}`}>
        <div
          className={cn(
            "relative overflow-hidden rounded-2xl bg-muted ring-2 ring-brand/35 ring-inset transition-shadow duration-300 group-hover:shadow-xl group-hover:shadow-brand/15 group-focus-within:ring-brand/55 dark:group-hover:shadow-black/35",
            large ? "aspect-[16/10] md:aspect-[5/3]" : "aspect-[16/10]",
          )}
        >
          {c.cover ? (
            // Whole cover, not a crop; extra bottom padding keeps it clear of the caption below
            <ShotImage
              src={c.cover}
              logo={c.logo}
              name={c.name}
              slug={c.slug}
              padding="px-4 pt-4 pb-24 md:px-6 md:pt-6 md:pb-28"
            />
          ) : (
            <Cover
              src={null}
              logo={c.logo}
              name={c.name}
              slug={c.slug}
              className="transition-transform duration-500 group-hover:scale-[1.02]"
            />
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-4 pt-16 md:p-5 md:pt-20">
            <p className="line-clamp-2 text-[15px] leading-snug font-medium text-white md:text-base">{c.tagline}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-white/80">
              <span>{c.category}</span>
              {c.city ? (
                <>
                  <span aria-hidden>·</span>
                  <span>{c.city}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </Link>
      <div className="mt-3 flex items-center gap-2.5">
        <Logo src={c.logo} name={c.name} slug={c.slug} className="size-7 text-xs" />
        <Link href={`/p/${c.slug}`} className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold tracking-[-0.02em]">{c.name}</span>
        </Link>
        <VoteButton slug={c.slug} votes={c.votes} voted={c.voted} />
      </div>
    </article>
  );
}

function FeaturedCompact({ c }: { c: Card }) {
  return (
    <article className="group relative flex gap-3 rounded-2xl border border-border/80 bg-card/90 p-2.5 shadow-sm backdrop-blur-sm transition-colors hover:border-brand/30 hover:bg-card md:gap-3.5 md:p-3">
      <Link href={`/p/${c.slug}`} className="block shrink-0 outline-none" aria-hidden tabIndex={-1}>
        <div className="relative size-[72px] overflow-hidden rounded-xl bg-muted ring-1 ring-black/5 ring-inset sm:size-20 dark:ring-white/10">
          <Cover src={c.cover} logo={c.logo} name={c.name} slug={c.slug} className="transition-transform duration-300 group-hover:scale-105" />
        </div>
      </Link>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        <Link href={`/p/${c.slug}`} className="after:absolute after:inset-0">
          <span className="line-clamp-1 text-[15px] font-semibold tracking-[-0.01em]">{c.name}</span>
        </Link>
        <p className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">{c.tagline}</p>
        <span className="text-[11px] text-faint">{c.category}</span>
      </div>
      <VoteButton slug={c.slug} votes={c.votes} voted={c.voted} className="relative z-10 self-center" />
    </article>
  );
}

const SHELF_FADE = "4.5rem";

/** Edge fade on horizontal rails: masks the scroller so cards dissolve at the edge instead of a hard clip or color band. */
function shelfEdgeMask(canScroll: { left: boolean; right: boolean }): CSSProperties | undefined {
  if (!canScroll.left && !canScroll.right) return undefined;
  const gradient = canScroll.left && canScroll.right
    ? `linear-gradient(to right, transparent 0, #000 ${SHELF_FADE}, #000 calc(100% - ${SHELF_FADE}), transparent 100%)`
    : canScroll.right
      ? `linear-gradient(to right, #000 0, #000 calc(100% - ${SHELF_FADE}), transparent 100%)`
      : `linear-gradient(to right, transparent 0, #000 ${SHELF_FADE}, #000 100%)`;
  return { maskImage: gradient, WebkitMaskImage: gradient };
}

/** Netflix-style horizontal rail for one category, with smooth scroll arrows and a "See all" drill-down. */
function CategoryShelf({ category, cards, onSelect }: { category: string; cards: Card[]; onSelect: () => void }) {
  const railRef = useRef<HTMLUListElement>(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  const syncScroll = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setCanScroll((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    syncScroll();
    const ro = new ResizeObserver(syncScroll);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cards.length, syncScroll]);

  const scrollBy = (dir: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.round(el.clientWidth * 0.8), behavior: "smooth" });
  };

  const overflow = canScroll.left || canScroll.right;

  return (
    <section aria-labelledby={`shelf-${category}`}>
      <ShelfHeader
        id={`shelf-${category}`}
        category={category}
        count={cards.length}
        onSelect={onSelect}
        controls={
          overflow ? (
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                aria-label={`Scroll ${category} left`}
                disabled={!canScroll.left}
                onClick={() => scrollBy(-1)}
                className="inline-flex size-7 items-center justify-center rounded-full border border-input bg-card text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-30"
              >
                <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
              </button>
              <button
                type="button"
                aria-label={`Scroll ${category} right`}
                disabled={!canScroll.right}
                onClick={() => scrollBy(1)}
                className="inline-flex size-7 items-center justify-center rounded-full border border-input bg-card text-foreground transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-30"
              >
                <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
              </button>
            </div>
          ) : null
        }
      />
      <div className="relative -mx-4 md:mx-0">
        <ul
          ref={railRef}
          onScroll={syncScroll}
          style={shelfEdgeMask(canScroll)}
          className="scrollbar-none flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-4 px-4 pb-1 md:scroll-px-0 md:px-0"
        >
          {cards.map((c) => (
            <li key={c.slug} className="w-[272px] shrink-0 snap-start sm:w-[292px] lg:w-[296px]">
              <Shot c={c} hideCategory />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ShelfHeader({
  id,
  category,
  count,
  onSelect,
  controls,
}: {
  id: string;
  category: string;
  count: number;
  onSelect: () => void;
  controls?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <button type="button" onClick={onSelect} className="group inline-flex items-baseline gap-2.5 text-left">
        <h2 id={id} className="text-lg font-semibold tracking-[-0.02em] transition-colors group-hover:text-brand">
          {category}
        </h2>
        <span className="font-mono text-xs text-muted-foreground">{count}</span>
      </button>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onSelect}
          className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          See all
          <HugeiconsIcon icon={ArrowRight01Icon} size={13} />
        </button>
        {controls}
      </div>
    </div>
  );
}

/** Dribbble-style card: the image does the talking, details sit quietly underneath. */
function Shot({ c, hideCategory }: { c: Card; hideCategory?: boolean }) {
  return (
    <article className="group relative">
      <Link href={`/p/${c.slug}`} className="block outline-none" aria-label={`${c.name}: ${c.tagline}`}>
        <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-muted ring-1 ring-black/5 transition-shadow duration-300 ring-inset group-hover:shadow-xl group-hover:shadow-black/10 group-focus-within:ring-2 group-focus-within:ring-ring dark:ring-white/5 dark:group-hover:shadow-black/40">
          <Cover src={c.cover} logo={c.logo} name={c.name} slug={c.slug} className="transition-transform duration-500 group-hover:scale-[1.03]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end bg-gradient-to-t from-black/70 via-black/25 to-transparent p-4 pt-12 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
            <p className="line-clamp-2 text-[14px] leading-snug font-medium text-white">{c.tagline}</p>
          </div>
          {c.featured && (
            <span className="absolute top-3 left-3 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-medium backdrop-blur">
              Featured
            </span>
          )}
        </div>
      </Link>
      <div className="mt-3 flex items-center gap-2.5">
        <Logo src={c.logo} name={c.name} slug={c.slug} className="size-6 text-[11px]" />
        <Link href={`/p/${c.slug}`} className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold tracking-[-0.01em]">{c.name}</span>
        </Link>
        {!hideCategory && <span className="hidden text-xs text-faint sm:inline">{c.category}</span>}
        <VoteButton slug={c.slug} votes={c.votes} voted={c.voted} />
      </div>
    </article>
  );
}

const ROW =
  "grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-1 py-3.5 md:grid-cols-[minmax(0,2.2fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,0.7fr)_auto_auto] md:px-2";
const ROW_COMPACT =
  "grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-1 py-3.5 md:grid-cols-[minmax(0,2.5fr)_minmax(0,1.1fr)_minmax(0,0.8fr)_auto_auto] md:px-2";

/** Arc-alternatives-style table: dense, scannable, one product per line. */
function List({ cards, hideCategory }: { cards: Card[]; hideCategory?: boolean }) {
  const row = hideCategory ? ROW_COMPACT : ROW;
  return (
    <div className="border-t">
      <div className={cn(row, "hidden border-b py-2.5 text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase md:grid")}>
        <span>Product</span>
        {!hideCategory && <span>Category</span>}
        <span>Platforms</span>
        <span>City</span>
        <span className="w-14 text-center">Votes</span>
        <span className="w-[92px]" />
      </div>
      {cards.map((c) => (
        <div key={c.slug} className={cn(row, "group relative border-b transition-colors hover:bg-muted")}>
          <div className="flex min-w-0 items-center gap-3">
            <Logo src={c.logo} name={c.name} slug={c.slug} className="size-9 text-sm" />
            <div className="min-w-0">
              <Link href={`/p/${c.slug}`} className="font-semibold tracking-[-0.01em] after:absolute after:inset-0">
                {c.name}
              </Link>
              <p className="truncate text-[13px] text-muted-foreground">{c.tagline}</p>
            </div>
          </div>
          {!hideCategory && <span className="hidden text-sm text-muted-foreground md:block">{c.category}</span>}
          <span className="hidden truncate text-[13px] text-muted-foreground md:block">
            {c.platforms.length ? c.platforms.join(" · ") : <span className="text-faint">—</span>}
          </span>
          <span className="hidden text-sm text-muted-foreground md:block">{c.city}</span>
          <VoteButton slug={c.slug} votes={c.votes} voted={c.voted} className="relative z-10" />
          <a
            href={c.website}
            target="_blank"
            rel="noopener"
            className="relative z-10 hidden h-8 w-[92px] items-center justify-center rounded-[9px] border bg-card text-[13px] text-muted-foreground transition-colors hover:text-foreground md:inline-flex"
            title={hostname(c.website)}
          >
            Visit ↗
          </a>
        </div>
      ))}
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-9 rounded-[10px] border bg-card px-3 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
        on && "border-brand/40 bg-brand-soft text-foreground",
      )}
    >
      {children}
    </button>
  );
}

function Segmented<V extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: V;
  onChange: (v: V) => void;
  options: { value: V; label: string; content: React.ReactNode }[];
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex w-max gap-0.5 rounded-[10px] border border-input bg-card p-[3px]">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.label}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              on && "bg-accent font-medium text-foreground hover:bg-accent",
            )}
          >
            {o.content}
          </button>
        );
      })}
    </div>
  );
}
