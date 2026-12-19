import { defineConfig } from "vite-plus";

// Vite+ (vp) toolchain: tests, lint, format.
export default defineConfig({
  server: { port: 3000 },
  test: { include: ["test/**/*.test.ts"] },
});
