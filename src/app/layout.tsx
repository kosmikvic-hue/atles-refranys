import type { Metadata } from "next";
import { Lora, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import "@/estil/marca/tokens.css";
import "@/estil/marca/marca.css";
import "@/estil/base.css";
import { TargetaDonacio } from "@/components/donacions/TargetaDonacio";
import { Capcalera, Peu, SaltaAlContingut } from "@/components/marc/Marc";

const lora = Lora({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-lora",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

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

export default async function Arrel({ children }: { children: ReactNode }) {
  // Llegeix el nonce del proxy perquè totes les pàgines, també la 404, es renderitzin a cada petició:
  // una pàgina estàtica no pot portar el nonce i la CSP amb «strict-dynamic» en bloquejaria els scripts.
  await headers();
  return (
    <html lang="ca" className={`${lora.variable} ${plusJakarta.variable}`}>
      <body>
        <SaltaAlContingut />
        <Capcalera />
        {children}
        <TargetaDonacio />
        <Peu />
      </body>
    </html>
  );
}
