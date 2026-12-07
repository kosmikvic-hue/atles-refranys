import { defineConfig, devices } from "@playwright/test";
import { DISPOSITIUS } from "./tests/e2e/dispositius";

const port = Number(process.env["PORT"] ?? 3000);

export default defineConfig({
  testDir: "tests/e2e",
  testIgnore: "dispositius.ts",
  fullyParallel: false,
  forbidOnly: Boolean(process.env["CI"]),
  retries: 0,
  reporter: process.env["CI"] ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://127.0.0.1:${port}`, locale: "ca-ES", trace: "retain-on-failure" },
  projects: DISPOSITIUS.map((d) => ({
    name: d.nom,
    use: {
      ...devices["Desktop Chrome"],
      viewport: { width: d.amplada, height: d.alcada },
      hasTouch: true,
      isMobile: d.mobil,
    },
    metadata: { midaDelMapa: d.midaDelMapa },
  })),
  webServer: {
    command: `pnpm start --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env["CI"],
    timeout: 120_000,
  },
});
