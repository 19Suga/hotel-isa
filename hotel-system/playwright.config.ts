import { defineConfig } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { env } from 'node:process'
import { parseEnv } from 'node:util'

function leerVariables(nombreArchivo: string) {
  const archivo = new URL(nombreArchivo, import.meta.url)
  return existsSync(archivo) ? parseEnv(readFileSync(archivo, 'utf8')) : {}
}

const variablesPruebas = leerVariables('.env.e2e')
const variablesRequeridas = [
  'E2E_SUPABASE_URL',
  'E2E_SUPABASE_ANON_KEY',
  'E2E_ADMIN_EMAIL',
  'E2E_ADMIN_PASSWORD',
  'E2E_CLIENT_EMAIL',
  'E2E_CLIENT_PASSWORD',
] as const

for (const nombre of variablesRequeridas) {
  const valor = env[nombre] ?? variablesPruebas[nombre]
  if (!valor?.trim()) {
    throw new Error(`Falta ${nombre}. Configura un entorno de pruebas con .env.e2e.example.`)
  }
  env[nombre] = valor
}

for (const nombre of ['E2E_SUPERVISOR_EMAIL', 'E2E_SUPERVISOR_PASSWORD'] as const) {
  const valor = env[nombre] ?? variablesPruebas[nombre]
  if (valor?.trim()) env[nombre] = valor
}

const supabasePruebas = new URL(env.E2E_SUPABASE_URL!)
if (supabasePruebas.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(supabasePruebas.hostname) || supabasePruebas.port !== '55421') {
  throw new Error('Las pruebas operativas solo admiten Supabase local en 127.0.0.1:55421.')
}
const urlsOtrosEntornos = [
  env.VITE_SUPABASE_URL,
  ...['.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local']
    .map(archivo => leerVariables(archivo).VITE_SUPABASE_URL),
]

if (urlsOtrosEntornos.some(url => url?.trim() && new URL(url).origin === supabasePruebas.origin)) {
  throw new Error('Las pruebas E2E requieren un proyecto Supabase distinto de desarrollo y producción.')
}

const urlWebPruebas = 'http://127.0.0.1:5174'

export default defineConfig({
  testDir: './src/e2e',
  testMatch: 'hotel.spec.ts',
  timeout: 30000,
  retries: 0,
  use: {
    baseURL: urlWebPruebas,
    headless: true,
    screenshot: 'only-on-failure',
    video: 'off',
  },
  webServer: {
    command: 'npm run dev -- --mode e2e --host 127.0.0.1 --port 5174 --strictPort',
    url: urlWebPruebas,
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: supabasePruebas.href,
      VITE_SUPABASE_ANON_KEY: env.E2E_SUPABASE_ANON_KEY!,
    },
    timeout: 30000,
  },
})
