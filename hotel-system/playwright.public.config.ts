import { defineConfig } from '@playwright/test'

// Flujos públicos ejecutables sin cuentas ni datos del hotel real.
// Las pruebas operativas con Supabase local usan playwright.config.ts.
export default defineConfig({
  testDir: './src/e2e/public',
  timeout: 20_000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5175',
    browserName: 'chromium',
    headless: true,
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5175 --strictPort',
    url: 'http://127.0.0.1:5175',
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      VITE_SUPABASE_URL: 'http://127.0.0.1:54321',
      VITE_SUPABASE_ANON_KEY: 'clave-ficticia-solo-para-flujos-publicos',
    },
  },
})
