import { randomUUID } from "node:crypto";
import { defineConfig } from "@playwright/test";
import { resolve, join } from "node:path";
import { existsSync } from "node:fs";

// The Playwright launcher passes the same generated release to Vite and workers.
const testRelease = (process.env.HL_TEST_RELEASE ??= randomUUID());
const backend = resolve(
  process.env.HYPERLIQUID_BACKEND_DIR ?? "../hyperliquid-connectors",
);
const python = join(backend, ".venv/bin/python");
if (!existsSync(join(backend, "tests/site_server.py")) || !existsSync(python))
  throw new Error(
    "Set HYPERLIQUID_BACKEND_DIR and install the Hyperliquid backend test dependencies.",
  );
export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  timeout: 35000,
  retries: 0,
  use: { trace: "off", screenshot: "off", video: "off" },
  webServer: [
    {
      cwd: backend,
      command: ".venv/bin/python -B tests/site_server.py",
      port: 8517,
      env: { PYTHONPATH: join(backend, "src") },
      reuseExistingServer: false,
    },
    {
      command: "npm run dev",
      url: "http://127.0.0.1:5574",
      env: { HYPERLIQUID_LOCAL_API_TOKEN: "site-owner" },
      reuseExistingServer: false,
    },
    {
      command:
        "npm run build -- --outDir dist-e2e && npm run preview -- --outDir dist-e2e --host 127.0.0.1 --port 4574 --strictPort",
      url: "http://127.0.0.1:4574",
      env: {
        VITE_COMMAND_CENTER_ORIGINS: "http://127.0.0.1:4575",
        VITE_HYPERLIQUID_API_RELEASE_UID: testRelease,
      },
      reuseExistingServer: false,
    },
  ],
});
