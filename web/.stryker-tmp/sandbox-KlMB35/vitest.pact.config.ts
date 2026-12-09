// @ts-nocheck
import { defineConfig } from "vitest/config";

// Contract tests talk to Pact's mock server over real HTTP, so they run in Node without
// the component tests' setup (which intercepts every request with MSW).
export default defineConfig({
  test: { environment: "node", include: ["pact/**/*.pact.test.ts"], fileParallelism: false },
});
