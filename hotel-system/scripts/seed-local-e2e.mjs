import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { createClient } from '@supabase/supabase-js'

const envFile = new URL('../.env.e2e', import.meta.url)
const fileValues = existsSync(envFile) ? parseEnv(readFileSync(envFile, 'utf8')) : {}
const value = name => process.env[name] || fileValues[name]
const required = name => {
  const result = value(name)
  if (!result || result.startsWith('REEMPLAZAR')) throw new Error(`Falta ${name} del Supabase local`)
  return result
}

const url = new URL(required('E2E_SUPABASE_URL'))
if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname) || url.port !== '55421') {
  throw new Error('El sembrador solo admite Supabase local en http://127.0.0.1:55421')
}
const admin = createClient(url.href, required('E2E_SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function dataOrThrow(promise, label) {
  const { data, error } = await promise
  if (error) throw new Error(`${label}: ${error.message}`)
  return data
}

async function existingAuthUser(email) {
  for (let page = 1; page <= 20; page += 1) {
    const data = await dataOrThrow(admin.auth.admin.listUsers({ page, perPage: 100 }), 'Listar cuentas locales')
    const user = data.users.find(item => item.email?.toLowerCase() === email.toLowerCase())
    if (user) return user
    if (data.users.length < 100) break
  }
  return null
}

async function authUser(email, password, name) {
  const existing = await existingAuthUser(email)
  if (existing) {
    await dataOrThrow(
      admin.auth.admin.updateUserById(existing.id, { password, email_confirm: true }),
      'Actualizar cuenta ficticia local',
    )
    return existing.id
  }
  const data = await dataOrThrow(
    admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { nombre_completo: name },
    }),
    'Crear cuenta ficticia local',
  )
  return data.user.id
}

async function profile(roleName, email, password, name) {
  const role = await dataOrThrow(admin.from('roles').select('id').eq('nombre', roleName).single(), 'Buscar rol local')
  const authId = await authUser(email, password, name)
  const result = await dataOrThrow(
    admin.from('usuarios').upsert({
      id: authId, auth_user_id: authId, rol_id: role.id, correo: email,
      nombre_completo: name, estado: 'activo',
    }, { onConflict: 'auth_user_id' }).select('id').single(),
    'Asociar perfil ficticio',
  )
  return result.id
}

const adminEmail = required('E2E_ADMIN_EMAIL')
const clientEmail = required('E2E_CLIENT_EMAIL')
const adminId = await profile('Administrador', adminEmail, required('E2E_ADMIN_PASSWORD'), 'Administrador Pruebas')
const clientId = await profile('Cliente', clientEmail, required('E2E_CLIENT_PASSWORD'), 'Cliente Pruebas')

await dataOrThrow(admin.from('personal').upsert({
  usuario_id: adminId, codigo_empleado: 'E2EADMIN', cargo: 'Administrador', estado: 'activo',
}, { onConflict: 'usuario_id' }), 'Asociar administrador al personal')

const client = await dataOrThrow(admin.from('clientes').upsert({
  usuario_id: clientId, tipo_documento: 'CI', numero_documento: 'E2E100001',
}, { onConflict: 'usuario_id' }).select('id').single(), 'Asociar cliente ficticio')

const entry = new Date()
entry.setUTCDate(entry.getUTCDate() + 3)
const departure = new Date(entry)
departure.setUTCDate(departure.getUTCDate() + 1)
const reservation = await dataOrThrow(admin.from('reservas').upsert({
  codigo_reserva: 'RES-2026-000001', cliente_id: client.id,
  fecha_entrada: entry.toISOString().slice(0, 10),
  fecha_salida: departure.toISOString().slice(0, 10),
  cantidad_adultos: 1, cantidad_ninos: 0, estado: 'confirmada',
  origen: 'web', total_estimado: 180,
}, { onConflict: 'codigo_reserva' }).select('id').single(), 'Crear reserva ficticia')

const room = await dataOrThrow(admin.from('habitaciones').select('id').eq('numero', 'E2E101').single(), 'Buscar habitación local')
const tariff = await dataOrThrow(admin.from('tarifas').select('id').eq('nombre', 'Tarifa E2E').single(), 'Buscar tarifa local')
const details = await dataOrThrow(admin.from('detalle_reserva').select('id')
  .eq('reserva_id', reservation.id).eq('habitacion_id', room.id), 'Buscar detalle local')
if (details.length === 0) {
  await dataOrThrow(admin.from('detalle_reserva').insert({
    reserva_id: reservation.id, habitacion_id: room.id, tarifa_id: tariff.id,
    precio_noche: 180, noches: 1, subtotal: 180,
  }), 'Crear detalle de reserva ficticia')
}

console.log('Cuentas, habitación y reserva ficticias listas en Supabase local.')
