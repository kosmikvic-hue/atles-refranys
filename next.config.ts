import type { NextConfig } from "next";
import { CAPCALERES_SEGURETAT } from "./src/seguretat/capcaleres";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers() {
    return Promise.resolve([
      {
        source: "/:path*",
        headers: Object.entries(CAPCALERES_SEGURETAT).map(([key, value]) => ({ key, value })),
      },
    ]);
  },
};

export default config;
