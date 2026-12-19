"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" || path.startsWith("/p/") : path.startsWith(href);
  return (
    <Link
      href={href}
      className={cn(
        "rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:text-foreground max-sm:hidden",
        active && "text-foreground",
      )}
    >
      {children}
    </Link>
  );
}
