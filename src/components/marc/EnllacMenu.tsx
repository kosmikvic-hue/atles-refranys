"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Enllaç del menú; marca la pàgina on som amb aria-current. */
export function EnllacMenu({ href, children }: { href: string; children: ReactNode }) {
  const pathname = usePathname();
  const actual = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={actual ? "page" : undefined}>
      {children}
    </Link>
  );
}
