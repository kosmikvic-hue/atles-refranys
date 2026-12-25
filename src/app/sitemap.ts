import type { MetadataRoute } from "next";
import { RUTES_PUBLIQUES_ESTATIQUES, URL_LLOC } from "@/domini/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  return RUTES_PUBLIQUES_ESTATIQUES.map((ruta) => ({ url: new URL(ruta, URL_LLOC).href }));
}
