import { supabase } from './supabase'
import { executeRpc } from '../repositories/rpcRepository'

export type ServicioCatalogo = { id: string; nombre: string; descripcion: string | null; tipo: string; precio: number | null; incluido: boolean | null; activo: boolean }
export type EventoSolicitud = { id: string; estado_anterior: string | null; estado_nuevo: string; observacion: string | null; actor_nombre?: string | null; created_at: string }
export type SolicitudServicio = {
  id: string; codigo: string; servicio_id: string; servicio_nombre: string; servicio_descripcion: string | null;
  servicio_tipo: string; precio_catalogo: number | null; incluido_catalogo: boolean | null; descripcion: string | null;
  estado: string; personal_id: string | null; responsable: string | null; observaciones: string | null;
  created_at: string; updated_at: string; historial: EventoSolicitud[];
}
export type SolicitudTrasladoCliente = {
  id: string; codigo: string; tipo: string; origen: string; destino: string; fecha_hora_solicitada: string;
  cantidad_pasajeros: number; informacion_vuelo: string | null; observaciones: string | null;
  contacto_nombre: string | null; contacto_telefono: string | null; estado: string;
  coordinador_personal_id: string | null; observacion_operativa: string | null; created_at: string; updated_at: string;
  historial: EventoSolicitud[];
}

export async function obtenerCatalogoServicios(): Promise<ServicioCatalogo[]> {
  const { data, error } = await supabase.from('servicios')
    .select('id,nombre,descripcion,tipo,precio,incluido,activo').eq('activo', true).order('nombre')
  if (error) throw new Error(error.message)
  return (data ?? []) as ServicioCatalogo[]
}

export async function crearSolicitudServicio(servicioId: string, descripcion: string): Promise<void> {
  await executeRpc('rpc_solicitar_servicio', { p_servicio_id: servicioId, p_descripcion: descripcion || null })
}

export async function obtenerMisSolicitudesServicio(): Promise<SolicitudServicio[]> {
  return (await executeRpc('rpc_mis_solicitudes_servicio') as SolicitudServicio[]) ?? []
}

export async function crearSolicitudTraslado(params: { origen: string; destino: string; fechaHora: string; pasajeros: number; vuelo: string; observaciones: string; contactoNombre: string; contactoTelefono: string }): Promise<void> {
  await executeRpc('rpc_solicitar_traslado', { p_tipo: 'huesped', p_origen: params.origen, p_destino: params.destino, p_fecha_hora: params.fechaHora, p_pasajeros: params.pasajeros, p_informacion_vuelo: params.vuelo || null, p_observaciones: params.observaciones || null, p_contacto_nombre: params.contactoNombre, p_contacto_telefono: params.contactoTelefono })
}

export async function obtenerMisTrasladosWeb(): Promise<SolicitudTrasladoCliente[]> {
  return (await executeRpc('rpc_mis_traslados') as SolicitudTrasladoCliente[]) ?? []
}
