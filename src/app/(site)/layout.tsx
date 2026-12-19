import Link from "next/link";
import { cms } from "@/mnml";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavLink } from "@/components/nav-link";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await cms.getSingleton("settings");
  const disclaimer = settings?.disclaimer?.trim();

  return (
    <div className="site flex min-h-dvh flex-col">
      <cms.PreviewBanner />
      <div className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-4 md:px-8">
        <header className="flex items-center justify-between gap-3 py-[18px]">
          <Link href="/" className="flex items-center" aria-label="zindua">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/zindua-logo.svg" alt="zindua" className="h-7 w-auto dark:hidden" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/zindua-logo-white.svg" alt="zindua" className="hidden h-7 w-auto dark:block" />
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            <NavLink href="/">Products</NavLink>
            <NavLink href="/makers">Makers</NavLink>
            <Link
              href="/submit"
              className="ml-2 inline-flex h-9 items-center rounded-[10px] bg-foreground px-3.5 font-medium text-background transition-opacity hover:opacity-85"
            >
              Submit
            </Link>
            <ThemeToggle />
          </nav>
        </header>

        <div className="flex-1">{children}</div>

        <footer className="mt-16 border-t pt-8 pb-12 text-[13px] text-muted-foreground">
          <div className="flex flex-wrap justify-between gap-x-6 gap-y-2">
            <span>
              Built in Nairobi. Shipping something?{" "}
              <Link href="/submit" className="text-foreground underline underline-offset-2">
                Add it to the list
              </Link>
              .
            </span>
            <span>Votes are anonymous. Listings are reviewed by hand.</span>
          </div>
          {disclaimer && <p className="mt-4 max-w-3xl text-xs leading-relaxed text-faint">{disclaimer}</p>}
        </footer>
      </div>
    </div>
  );
}
