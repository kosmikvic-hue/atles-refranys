import type { NextConfig } from "next";
import { CAPCALERES_SEGURETAT } from "./src/seguretat/capcaleres";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "20kb" } },
  headers() {
    return Promise.resolve([
      {
        source: "/:path*",
        headers: Object.entries(CAPCALERES_SEGURETAT).map(([key, value]) => ({ key, value })),
      },
      {
        source: "/panell/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ]);
  },
};

export default config;
