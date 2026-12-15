
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: false,
    environment: "node",
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts"],
    coverage: {
      include: ["packages/**/*.ts"],
      exclude: ["**/*.test.ts", "**/index.ts"]
    }
  }
});
