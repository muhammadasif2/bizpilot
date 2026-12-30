import { defineConfig, devices } from "@playwright/test";
import { pointAtTestDatabase } from "./tests/test-env";

pointAtTestDatabase();
const url = "http://localhost:3100";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/integration/setup.ts",
  workers: 1,
  timeout: 90_000,
  use: { baseURL: url, ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } },
  webServer: {
    command: "npm run build && npx next start -p 3100",
    url: `${url}/login`,
    timeout: 240_000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL!,
      BETTER_AUTH_URL: url,
      EMAIL_TRANSPORT: "outbox",
    },
  },
});
