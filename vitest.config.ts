import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  resolve: { alias: { "@": src } },
  test: {
    projects: [
      {
        resolve: {
          alias: {
            "@": src,
            "server-only": fileURLToPath(new URL("./tests/suport/buit.ts", import.meta.url)),
          },
        },
        test: {
          name: "unitaris",
          include: ["tests/unitaris/**/*.test.ts", "tests/arquitectura/**/*.test.ts"],
          testTimeout: 30_000,
        },
      },
      {
        resolve: { alias: { "@": src } },
        test: {
          name: "bd",
          include: ["tests/bd/**/*.test.ts"],
          fileParallelism: false,
          testTimeout: 120_000,
          hookTimeout: 180_000,
        },
      },
    ],
  },
});
