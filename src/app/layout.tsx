import type { Metadata } from "next";
import { Lora, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import "@/estil/marca/tokens.css";
import "@/estil/marca/marca.css";
import "@/estil/base.css";
import { TargetaDonacio } from "@/components/donacions/TargetaDonacio";
import { Capcalera, Peu, SaltaAlContingut } from "@/components/marc/Marc";
import { DESCRIPCIO_PORTADA, IMATGE_OG, NOM_LLOC, TITOL_PORTADA, URL_LLOC } from "@/domini/seo";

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
  metadataBase: new URL(URL_LLOC),
  title: {
    default: TITOL_PORTADA,
    template: `%s · ${NOM_LLOC}`,
  },
  description: DESCRIPCIO_PORTADA,
  applicationName: NOM_LLOC,
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-48.png", sizes: "48x48", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    locale: "ca_ES",
    siteName: NOM_LLOC,
    url: "/",
    title: TITOL_PORTADA,
    description: DESCRIPCIO_PORTADA,
    images: [
      {
        url: IMATGE_OG,
        width: 1200,
        height: 630,
        alt: "Atles de refranys dels Països Catalans — mapa i recull de més d’11.400 dites en català",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITOL_PORTADA,
    description: DESCRIPCIO_PORTADA,
    images: [IMATGE_OG],
  },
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
