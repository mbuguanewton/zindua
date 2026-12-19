"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Cover, ShotImage } from "@/components/product-visuals";
import { cn } from "@/lib/utils";

const HEIGHT = "h-[240px] sm:h-[290px] md:h-[380px] lg:h-[470px] xl:h-[540px]";
const EASE = "cubic-bezier(0.2, 0, 0, 1)";

type Props = {
  shots: string[];
  name: string;
  slug: string;
  logo: string | null;
};

export function ScreenshotCarousel({ shots, name, slug, logo }: Props) {
  const sources = shots.length ? shots : [null];

  if (sources.length <= 1) {
    const src = sources[0];
    return (
      <div className="mt-8">
        <div
          className={cn(
            "w-full overflow-hidden rounded-[22px] sm:rounded-[40px] bg-muted ring-1 ring-black/5 ring-inset dark:ring-white/5",
            HEIGHT,
          )}
        >
          {src ? (
            <ShotImage src={src} logo={logo} name={name} slug={slug} />
          ) : (
            <Cover src={null} logo={logo} name={name} slug={slug} className="size-full object-cover" />
          )}
        </div>
      </div>
    );
  }

  return <Carousel sources={sources as string[]} name={name} slug={slug} logo={logo} />;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * M3 Expressive "multi-browse" carousel.
 * Native scroll-snap drives a virtual track (one snap point per item). Item widths and
 * positions are computed from scroll progress, so the large item shrinks as the next grows.
 */
function Carousel({
  sources,
  name,
  slug,
  logo,
}: {
  sources: string[];
  name: string;
  slug: string;
  logo: string | null;
}) {
  const n = sources.length;
  const railRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const rafRef = useRef(0);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(0);

  const compact = width < 640;
  const gap = compact ? 6 : 8;
  const small = compact ? 14 : width < 1024 ? 40 : 80; // width of the squeezed slides
  // Scroll distance per item (only sets the swipe feel; layout below is independent of it)
  const step = Math.round(width * (compact ? 0.78 : 0.62)) + gap;
  // Widest an active slide can get, and the image box used for all slides
  const baseW = Math.max(1, width - 4 * (small + gap));

  const apply = useCallback(
    (progress: number) => {
      if (!width) return;
      const a = Math.min(n - 1, Math.floor(progress));
      const f = a >= n - 1 ? 0 : progress - a;
      // Active slide fills whatever the (up to 2) squeezed slides on each side leave over
      const full = (k: number) => width - (Math.min(2, k) + Math.min(2, n - 1 - k)) * (small + gap);

      const w: number[] = new Array(n).fill(0);
      for (let i = Math.max(0, a - 2); i <= Math.min(n - 1, a + 3); i++) {
        const k = i - a;
        w[i] =
          k === -2 ? small * (1 - f)
          : k === -1 ? small
          : k === 0 ? lerp(full(a), small, f)
          : k === 1 ? lerp(small, full(Math.min(n - 1, a + 1)), f)
          : k === 2 ? small
          : small * f;
      }
      // Gaps shrink away with their slide; hand any rounding leftover to the slides in transition
      const g = w.map((x) => gap * Math.min(1, x / small));
      const excess = width - w.reduce((t, x) => t + x, 0) - g.reduce((t, x) => t + x, 0);
      w[a] += excess * (1 - f);
      if (a + 1 < n) w[a + 1] += excess * f;

      let x = 0;
      for (let i = 0; i < n; i++) {
        const el = itemRefs.current[i];
        if (el) {
          el.style.width = `${w[i]}px`;
          el.style.transform = `translate3d(${x}px,0,0)`;
          el.style.visibility = w[i] < 1 || x > width ? "hidden" : "visible";
          const inner = el.firstElementChild as HTMLElement | null;
          if (inner) inner.style.width = `${Math.max(baseW, w[i])}px`;
          if (w[i] <= small + 1) el.setAttribute("aria-hidden", "true");
          else el.removeAttribute("aria-hidden");
        }
        x += w[i] + g[i];
      }
    },
    [width, small, gap, baseW, n],
  );

  const onScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const el = railRef.current;
      if (!el || !step) return;
      const p = Math.min(n - 1, Math.max(0, el.scrollLeft / step));
      apply(p);
      const next = Math.round(p);
      setActive((prev) => (prev === next ? prev : next));
    });
  }, [apply, n, step]);

  // Measure the rail
  useEffect(() => {
    const el = railRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Re-apply layout when dimensions change (keep the current item in place)
  useLayoutEffect(() => {
    const el = railRef.current;
    if (!el || !step) return;
    el.scrollLeft = active * step;
    apply(el.scrollLeft / step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apply, step]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const goTo = useCallback(
    (index: number) => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      railRef.current?.scrollTo({ left: index * step, behavior: reduce ? "auto" : "smooth" });
    },
    [step],
  );

  const move = useCallback(
    (dir: -1 | 1) => goTo(Math.min(n - 1, Math.max(0, active + dir))),
    [active, goTo, n],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [move]);

  const height = HEIGHT;

  return (
    <section className="relative mt-8" aria-roledescription="carousel" aria-label={`${name} screenshots`}>
      <div className="relative">
        <div
          ref={railRef}
          onScroll={onScroll}
          className="scrollbar-none w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        >
          <div className={cn("relative", height)} style={{ width: width ? (n - 1) * step + width : "100%" }}>
            {/* snap points: one per item */}
            {sources.map((_, i) => (
              <div
                key={i}
                aria-hidden
                className="absolute top-0 h-full w-px snap-start"
                style={{ left: i * step }}
              />
            ))}
            <ul className={cn("sticky left-0 overflow-hidden", height, !width && "invisible")} style={{ width: width || "100%" }}>
              {sources.map((src, i) => (
                <li
                  key={`${i}-${src}`}
                  ref={(node) => {
                    itemRefs.current[i] = node;
                  }}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`Screenshot ${i + 1} of ${n}`}
                  onClick={() => i !== active && goTo(i)}
                  className={cn(
                    "absolute top-0 left-0 h-full overflow-hidden rounded-[22px] sm:rounded-[40px] bg-muted ring-1 ring-black/5 ring-inset will-change-[width,transform] dark:ring-white/5",
                    i !== active && "cursor-pointer",
                  )}
                >
                  <div
                    className="absolute inset-y-0 left-1/2 -translate-x-1/2"
                    style={{ width: baseW }}
                  >
                    <ShotImage src={src} logo={logo} name={name} slug={slug} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-y-0 left-2 z-10 flex items-center">
          <NavFab dir="left" disabled={active <= 0} onClick={() => move(-1)} />
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-2 z-10 flex items-center">
          <NavFab dir="right" disabled={active >= n - 1} onClick={() => move(1)} />
        </div>
      </div>

      <div className="mt-3 flex justify-center gap-1.5" role="tablist" aria-label="Screenshot pages">
        {sources.map((_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={`Screenshot ${i + 1}`}
            onClick={() => goTo(i)}
            className={cn(
              "rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none",
              i === active ? "h-2 w-6 bg-foreground" : "size-2 bg-muted-foreground/40 hover:bg-muted-foreground/60",
            )}
            style={{ transitionTimingFunction: EASE }}
          />
        ))}
      </div>
    </section>
  );
}

function NavFab({ dir, disabled, onClick }: { dir: "left" | "right"; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={dir === "left" ? "Previous screenshot" : "Next screenshot"}
      onClick={onClick}
      className="pointer-events-auto inline-flex size-9 items-center justify-center rounded-full border border-border/80 bg-card/95 text-foreground shadow-sm backdrop-blur transition-opacity disabled:pointer-events-none disabled:opacity-35"
    >
      <HugeiconsIcon icon={dir === "left" ? ArrowLeft01Icon : ArrowRight01Icon} size={17} />
    </button>
  );
}