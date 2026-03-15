/**
 * Vitest configuration for unit and integration style tests.
 */

import path from "node:path";
import { defineConfig } from "vitest/config";

// Configure alias resolution to match application tsconfig paths.
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
