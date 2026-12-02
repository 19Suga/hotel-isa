import { executeRpc } from '../repositories/rpcRepository'
import { supabaseClient } from '../lib/supabaseClient'

export type AudienciaComunicado = 'todo_personal' | 'area' | 'rol' | 'empleados'

export interface ComunicadoPersonal {
  id: string
  titulo: string
  mensaje: string
  audiencia: AudienciaComunicado
  fecha_expiracion: string | null
  archivado: boolean
  creado_por_nombre: string | null
  created_at: string
  leido?: boolean
  leidos?: number
  destinatarios?: number
}

export interface DestinatarioComunicado {
  personal_id: string
  nombre: string
  area: string | null
  rol: string | null
  leido: boolean
  leido_en: string | null
}

export interface PermisoIndividualPersonal {
  permiso: string
  permitido: boolean
  motivo: string
  actualizado_en: string
}

export interface EstadoCuentaPersonal {
  personal_id: string
  nombre: string
  correo: string | null
  rol: string | null
  estado_laboral: string
  cuenta_vinculada: boolean
  estado_perfil: string | null
}

export const PERMISOS_PERSONAL = [
  'reservas.leer', 'reservas.gestionar', 'habitaciones.gestionar', 'checkin.gestionar',
  'checkout.gestionar', 'housekeeping.gestionar', 'incidencias.gestionar', 'servicios.gestionar',
  'mantenimiento.gestionar', 'inventario.gestionar', 'turnos.gestionar', 'personal.gestionar',
  'comunicados.gestionar', 'reportes.leer', 'auditoria.leer',
] as const

export interface CrearComunicadoPersonal {
  titulo: string
  mensaje: string
  audiencia: AudienciaComunicado
  rol?: string | null
  area?: string | null
  personalIds?: string[]
  fechaExpiracion?: string | null
}

export function validarComunicadoPersonal(input: CrearComunicadoPersonal): string | null {
  if (input.titulo.trim().length < 3) return 'El título debe tener al menos 3 caracteres.'
  if (input.mensaje.trim().length < 10) return 'El comunicado debe tener al menos 10 caracteres.'
  if (input.audiencia === 'area' && !input.area?.trim()) return 'Selecciona un área para el comunicado.'
  if (input.audiencia === 'rol' && !input.rol?.trim()) return 'Selecciona un rol para el comunicado.'
  if (input.audiencia === 'empleados' && !input.personalIds?.length) return 'Selecciona al menos un empleado.'
  return null
}

export function validarMotivoDecisionPersonal(motivo: string): string | null {
  const length = motivo.trim().length
  return length < 5 || length > 300 ? 'El motivo debe tener entre 5 y 300 caracteres.' : null
}

export async function obtenerComunicadosPersonalAdmin(): Promise<ComunicadoPersonal[]> {
  return (await executeRpc('rpc_comunicados_personal_admin')) as ComunicadoPersonal[] ?? []
}

export async function crearComunicadoPersonal(input: CrearComunicadoPersonal): Promise<void> {
  const validationError = validarComunicadoPersonal(input)
  if (validationError) throw new Error(validationError)
  await executeRpc('rpc_crear_comunicado_personal', {
    p_titulo: input.titulo.trim(),
    p_mensaje: input.mensaje.trim(),
    p_audiencia: input.audiencia,
    p_rol: input.audiencia === 'rol' ? input.rol : null,
    p_area: input.audiencia === 'area' ? input.area?.trim() : null,
    p_personal_ids: input.audiencia === 'empleados' ? input.personalIds : [],
    p_fecha_expiracion: input.fechaExpiracion || null,
  })
}

export async function obtenerDestinatariosComunicado(id: string): Promise<DestinatarioComunicado[]> {
  return (await executeRpc('rpc_destinatarios_comunicado_personal', { p_comunicado_id: id })) as DestinatarioComunicado[] ?? []
}

export async function archivarComunicadoPersonal(id: string): Promise<void> {
  await executeRpc('rpc_archivar_comunicado_personal', { p_comunicado_id: id })
}

export async function obtenerMisComunicadosPersonal(): Promise<ComunicadoPersonal[]> {
  return (await executeRpc('rpc_mis_comunicados_personal')) as ComunicadoPersonal[] ?? []
}

export async function marcarComunicadoPersonalLeido(id: string): Promise<void> {
  await executeRpc('rpc_marcar_comunicado_personal_leido', { p_comunicado_id: id })
}

export async function invitarCuentaPersonal(personalId: string): Promise<void> {
  if (!personalId.trim()) throw new Error('Selecciona un registro laboral válido.')
  const { error } = await supabaseClient.functions.invoke('invitar-personal', { body: { personal_id: personalId } })
  if (error) throw new Error(error.message || 'No se pudo enviar la invitación de acceso.')
}

export async function cambiarEstadoCuentaPersonal(personalId: string, accion: 'suspender' | 'reactivar', motivo: string): Promise<void> {
  if (!personalId.trim()) throw new Error('Selecciona un registro laboral válido.')
  const validation = validarMotivoDecisionPersonal(motivo)
  if (validation) throw new Error(validation)
  const { error } = await supabaseClient.functions.invoke('gestionar-cuenta-personal', {
    body: { personal_id: personalId, accion, motivo: motivo.trim() },
  })
  if (error) throw new Error(error.message || 'No se pudo cambiar el estado de la cuenta.')
}

export async function obtenerPermisosIndividuales(personalId: string): Promise<PermisoIndividualPersonal[]> {
  return (await executeRpc('rpc_listar_permisos_individuales', { p_personal_id: personalId })) as PermisoIndividualPersonal[] ?? []
}

export async function obtenerEstadosCuentaPersonal(): Promise<EstadoCuentaPersonal[]> {
  return (await executeRpc('rpc_estado_cuentas_personal')) as EstadoCuentaPersonal[] ?? []
}

export async function establecerPermisoIndividual(params: { personalId: string; permiso: string; permitido: boolean | null; motivo: string }): Promise<void> {
  if (!PERMISOS_PERSONAL.includes(params.permiso as typeof PERMISOS_PERSONAL[number])) throw new Error('El permiso solicitado no existe.')
  const error = validarMotivoDecisionPersonal(params.motivo)
  if (error) throw new Error(error)
  await executeRpc('rpc_establecer_permiso_individual', {
    p_personal_id: params.personalId,
    p_permiso: params.permiso,
    p_permitido: params.permitido,
    p_motivo: params.motivo.trim(),
  })
}
