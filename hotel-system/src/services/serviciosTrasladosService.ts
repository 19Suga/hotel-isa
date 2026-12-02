import { executeRpc } from '../repositories/rpcRepository'

export async function asignarServicio(id: string, personalId: string, observacion?: string): Promise<void> {
  await executeRpc('rpc_asignar_solicitud_servicio', { p_solicitud_id: id, p_personal_id: personalId, p_observacion: observacion || null })
}
export async function actualizarServicio(id: string, estado: string, observacion?: string): Promise<void> {
  await executeRpc('rpc_actualizar_solicitud_servicio', { p_solicitud_id: id, p_estado: estado, p_observacion: observacion || null })
}
export async function asignarTraslado(id: string, personalId: string, observacion?: string): Promise<void> {
  await executeRpc('rpc_asignar_traslado', { p_solicitud_id: id, p_personal_id: personalId, p_observacion: observacion || null })
}
export async function actualizarTraslado(id: string, estado: string, observacion?: string): Promise<void> {
  await executeRpc('rpc_actualizar_traslado', { p_solicitud_id: id, p_estado: estado, p_observacion: observacion || null })
}

export async function solicitarTrasladoInterno(params: { origen: string; destino: string; fechaHora: string; pasajeros: number; observaciones?: string }): Promise<void> {
  await executeRpc('rpc_solicitar_traslado', { p_tipo: 'interno_personal', p_origen: params.origen, p_destino: params.destino, p_fecha_hora: params.fechaHora, p_pasajeros: params.pasajeros, p_informacion_vuelo: null, p_observaciones: params.observaciones || null, p_contacto_nombre: null, p_contacto_telefono: null })
}
