// @ts-nocheck
/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the API runs on :5080 (dotnet run); Vite proxies to it so the
// browser sees one origin and the X-Api-Key header needs no CORS setup.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { "/api": { target: "http://localhost:5080", rewrite: (p) => p.replace(/^\/api/, "") } } },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["src/test/setup.ts"],
    exclude: ["**/node_modules/**", "pact/**"],
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/test/**", "src/main.tsx", "src/**/*.test.{ts,tsx}"],
      reporter: ["text-summary", "text"],
      thresholds: { lines: 90, statements: 90, functions: 85, branches: 85 },
    },
  },
});
