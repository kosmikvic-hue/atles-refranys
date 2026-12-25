import type { MetadataRoute } from "next";
import { URL_LLOC } from "@/domini/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/panell", "/api"] },
    sitemap: `${URL_LLOC}/sitemap.xml`,
  };
}
