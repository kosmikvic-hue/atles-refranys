import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Pagina } from "@/components/marc/Marc";

export const metadata: Metadata = {
  title: "Panell",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function LayoutPanell({ children }: { children: ReactNode }) {
  return <Pagina>{children}</Pagina>;
}
