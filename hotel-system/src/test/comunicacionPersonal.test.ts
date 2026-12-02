import { beforeEach, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ rpc: vi.fn(), invite: vi.fn() }))
vi.mock('../repositories/rpcRepository', () => ({ executeRpc: api.rpc }))
vi.mock('../lib/supabaseClient', () => ({ supabaseClient: { functions: { invoke: api.invite } } }))

import {
  crearComunicadoPersonal,
  cambiarEstadoCuentaPersonal,
  establecerPermisoIndividual,
  invitarCuentaPersonal,
  validarMotivoDecisionPersonal,
  validarComunicadoPersonal,
} from '../services/comunicacionPersonalService'
import { marcarLecturaLocal } from '../../../HotelApp/src/utils/comunicadosPersonal'
import type { ComunicadoRecibido } from '../../../HotelApp/src/services/comunicadosPersonalService'

beforeEach(() => vi.clearAllMocks())

it('exige un destino según el tipo de audiencia', () => {
  const base = { titulo: 'Cambio de horario', mensaje: 'El horario de recepción se actualiza mañana.' }
  expect(validarComunicadoPersonal({ ...base, audiencia: 'area' })).toBe('Selecciona un área para el comunicado.')
  expect(validarComunicadoPersonal({ ...base, audiencia: 'rol' })).toBe('Selecciona un rol para el comunicado.')
  expect(validarComunicadoPersonal({ ...base, audiencia: 'empleados' })).toBe('Selecciona al menos un empleado.')
})

it('valida contenido y audiencia antes de enviar', async () => {
  await expect(crearComunicadoPersonal({ titulo: 'a', mensaje: 'mensaje', audiencia: 'todo_personal' })).rejects.toThrow('al menos 3 caracteres')
  expect(api.rpc).not.toHaveBeenCalled()
})

it('usa la RPC interna y solo envía los campos del destino seleccionado', async () => {
  api.rpc.mockResolvedValue('comm-1')
  await crearComunicadoPersonal({ titulo: 'Aviso operativo', mensaje: 'La reunión será en el salón principal.', audiencia: 'area', area: 'Recepción', rol: 'Supervisor' })
  expect(api.rpc).toHaveBeenCalledWith('rpc_crear_comunicado_personal', {
    p_titulo: 'Aviso operativo', p_mensaje: 'La reunión será en el salón principal.', p_audiencia: 'area',
    p_rol: null, p_area: 'Recepción', p_personal_ids: [], p_fecha_expiracion: null,
  })
})

it('exige motivo para conceder o revocar permisos y envía la decisión a la RPC autorizada', async () => {
  expect(validarMotivoDecisionPersonal('  no  ')).toContain('5 y 300')
  await expect(establecerPermisoIndividual({ personalId: 'p1', permiso: 'inventario.gestionar', permitido: false, motivo: 'x' })).rejects.toThrow('5 y 300')
  expect(api.rpc).not.toHaveBeenCalled()
  await establecerPermisoIndividual({ personalId: 'p1', permiso: 'inventario.gestionar', permitido: false, motivo: 'Cambio autorizado por política interna' })
  expect(api.rpc).toHaveBeenCalledWith('rpc_establecer_permiso_individual', {
    p_personal_id: 'p1', p_permiso: 'inventario.gestionar', p_permitido: false, p_motivo: 'Cambio autorizado por política interna',
  })
})

it('envía una invitación por función de servidor sin tratar el estado laboral como cuenta Auth', async () => {
  api.invite.mockResolvedValue({ data: { invited: true, linked: true }, error: null })
  await invitarCuentaPersonal('p1')
  expect(api.invite).toHaveBeenCalledWith('invitar-personal', { body: { personal_id: 'p1' } })
})

it('no suspende una cuenta sin motivo y llama al endpoint de administración seguro', async () => {
  await expect(cambiarEstadoCuentaPersonal('p1', 'suspender', 'no')).rejects.toThrow('5 y 300')
  expect(api.invite).not.toHaveBeenCalled()
  api.invite.mockResolvedValue({ data: { personal_id: 'p1', estado_cuenta: 'inactivo' }, error: null })
  await cambiarEstadoCuentaPersonal('p1', 'suspender', 'Salida laboral confirmada')
  expect(api.invite).toHaveBeenCalledWith('gestionar-cuenta-personal', {
    body: { personal_id: 'p1', accion: 'suspender', motivo: 'Salida laboral confirmada' },
  })
})

it('marca como leído solo el comunicado seleccionado y conserva los demás', () => {
  const items = [
    { id: '1', leido: false, leido_en: null },
    { id: '2', leido: false, leido_en: null },
  ] as ComunicadoRecibido[]
  const updated = marcarLecturaLocal(items, '2', '2026-11-29T12:00:00.000Z')
  expect(updated[0]).toEqual(items[0])
  expect(updated[1]).toMatchObject({ id: '2', leido: true, leido_en: '2026-11-29T12:00:00.000Z' })
  expect(items[1].leido).toBe(false)
})
