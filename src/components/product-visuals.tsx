"use client";

import { useCallback, useState } from "react";
import { hueFor } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/** onError plus a check on mount: an image that failed before React hydrated never fires onError. */
function useBroken() {
  const [broken, setBroken] = useState(false);
  const ref = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth === 0) setBroken(true);
  }, []);
  return { broken, ref, onError: () => setBroken(true) };
}

/** The product's icon; falls back to its initial on a tinted tile if the image fails. */
export function Logo({
  src,
  name,
  slug,
  className,
}: {
  src: string | null;
  name: string;
  slug: string;
  className?: string;
}) {
  const { broken, ref, onError } = useBroken();
  const hue = hueFor(slug);
  return (
    <span
      className={cn(
        "relative inline-flex flex-none items-center justify-center overflow-hidden rounded-[22%] border bg-white font-semibold dark:border-white/10",
        className,
      )}
      style={{ color: `oklch(0.5 0.12 ${hue})` }}
    >
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote icons from many hosts
        <img ref={ref} src={src} alt="" className="size-full object-contain p-[12%]" onError={onError} />
      ) : (
        <span aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}

/** The card "shot": the cover image, or a soft gradient with the logo when there is none. */
export function Cover({
  src,
  logo,
  name,
  slug,
  className,
}: {
  src: string | null;
  logo: string | null;
  name: string;
  slug: string;
  className?: string;
}) {
  const { broken, ref, onError } = useBroken();
  const hue = hueFor(slug);
  if (src && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- covers come from the CMS and product sites
      <img
        ref={ref}
        src={src}
        alt=""
        loading="lazy"
        onError={onError}
        className={cn("size-full object-cover", className)}
      />
    );
  }
  return (
    <div
      className={cn("flex size-full items-center justify-center", className)}
      style={{
        background: `radial-gradient(120% 90% at 20% 10%, oklch(0.93 0.05 ${hue}), oklch(0.82 0.09 ${(hue + 40) % 360}))`,
      }}
    >
      <Logo src={logo} name={name} slug={slug} className="size-16 border-white/60 text-2xl shadow-lg shadow-black/10" />
    </div>
  );
}

/** Full screenshot, contained and centered, over a blurred copy of itself that fills the slide. */
export function ShotImage({
  src,
  logo,
  name,
  slug,
  padding = "p-3 sm:p-4 md:p-6",
}: {
  src: string;
  logo: string | null;
  name: string;
  slug: string;
  padding?: string;
}) {
  const [broken, setBroken] = useState(false);
  const imgRef = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth === 0) setBroken(true);
  }, []);

  if (broken) return <Cover src={null} logo={logo} name={name} slug={slug} className="size-full" />;

  return (
    <div className="relative size-full">
      {/* eslint-disable @next/next/no-img-element -- screenshots come from the CMS */}
      <img
        src={src}
        alt=""
        aria-hidden
        loading="lazy"
        className="absolute inset-0 size-full scale-125 object-cover opacity-80 blur-2xl saturate-150"
      />
      <div className="absolute inset-0 bg-black/10 dark:bg-black/25" />
      <div className={cn("relative flex size-full items-center justify-center", padding)}>
        <img
          ref={imgRef}
          src={src}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className="max-h-full max-w-full rounded-xl object-contain shadow-xl shadow-black/25 ring-1 ring-black/10"
        />
      </div>
      {/* eslint-enable @next/next/no-img-element */}
    </div>
  );
}
