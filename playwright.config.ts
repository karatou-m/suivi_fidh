import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:3000",
    locale: "fr-FR",
    timezoneId: "Europe/Paris",
    launchOptions: { executablePath: process.env.CHROME_PATH },
  },
  projects: [{ name: "iphone", use: { ...devices["iPhone 15"], browserName: "chromium" } }],
  webServer: { command: "npm run start", url: "http://localhost:3000/connexion", reuseExistingServer: true },
});
