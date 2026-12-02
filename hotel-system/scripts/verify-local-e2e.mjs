import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { createClient } from '@supabase/supabase-js'

const env = parseEnv(readFileSync(new URL('../.env.e2e', import.meta.url), 'utf8'))
assert.equal(env.E2E_SUPABASE_URL, 'http://127.0.0.1:55421', 'Solo se permite la API local')
const client = (key) => createClient(env.E2E_SUPABASE_URL, key, {
  auth: { autoRefreshToken: false, persistSession: false },
})
const privileged = client(env.E2E_SUPABASE_SERVICE_ROLE_KEY)

for (const role of ['ADMIN', 'CLIENT']) {
  const session = client(env.E2E_SUPABASE_ANON_KEY)
  const { data, error } = await session.auth.signInWithPassword({
    email: env[`E2E_${role}_EMAIL`], password: env[`E2E_${role}_PASSWORD`],
  })
  assert.ifError(error)
  assert.ok(data.user?.id, `Inicio de sesión ${role}`)
  const profile = await session.from('usuarios').select('id,roles(nombre)').eq('auth_user_id', data.user.id).single()
  assert.ifError(profile.error)
  assert.equal(profile.data?.roles?.nombre, role === 'ADMIN' ? 'Administrador' : 'Cliente')
  await session.auth.signOut()
}

const room = await privileged.from('habitaciones').select('id').eq('numero', 'E2E101').single()
assert.ifError(room.error)
assert.ok(room.data?.id)
const reservation = await privileged.from('reservas').select('id').eq('codigo_reserva', 'RES-2026-000001').single()
assert.ifError(reservation.error)
assert.ok(reservation.data?.id)
console.log('API local: 2 sesiones, perfiles, habitación y reserva ficticias verificadas.')
