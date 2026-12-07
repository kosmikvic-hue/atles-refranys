import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@/estil/marca/fonts.css";
import "@/estil/marca/tokens.css";
import "@/estil/marca/marca.css";
import "@/estil/base.css";
import { Capcalera, Peu, SaltaAlContingut } from "@/components/marc/Marc";

export const metadata: Metadata = {
  title: {
    default: "Dites i refranys dels Països Catalans",
    template: "%s · Dites i refranys dels Països Catalans",
  },
  description: "Cerca refranys en català i mira al mapa on es diuen. Dades de Viquidites (CC BY-SA 4.0).",
  icons: {
    icon: [
      { url: "/marca/favicon.svg", type: "image/svg+xml" },
      { url: "/marca/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/marca/apple-touch-icon.png",
  },
  manifest: "/marca/site.webmanifest",
};

export default function Arrel({ children }: { children: ReactNode }) {
  return (
    <html lang="ca">
      <body>
        <SaltaAlContingut />
        <Capcalera />
        {children}
        <Peu />
      </body>
    </html>
  );
}
