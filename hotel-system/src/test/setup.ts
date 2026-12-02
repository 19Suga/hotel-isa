import '@testing-library/jest-dom'
import { vi } from 'vitest'

// Valores ficticios para importar servicios sin depender del entorno de producción.
vi.stubEnv('VITE_SUPABASE_URL', 'https://example.supabase.co')
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key')
