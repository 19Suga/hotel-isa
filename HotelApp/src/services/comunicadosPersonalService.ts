import { supabase } from './supabase'
import { SupabaseRequestError } from './rpcError'

export interface ComunicadoRecibido {
  id: string
  titulo: string
  mensaje: string
  fecha_expiracion: string | null
  archivado: boolean
  created_at: string
  leido: boolean
  leido_en: string | null
  remitente: string | null
}

export async function obtenerMisComunicados(): Promise<ComunicadoRecibido[]> {
  const { data, error } = await supabase.rpc('rpc_mis_comunicados_personal')
  if (error) throw new SupabaseRequestError(error)
  return (data ?? []) as ComunicadoRecibido[]
}

export async function marcarComunicadoLeido(id: string): Promise<void> {
  if (!id.trim()) throw new Error('Comunicado no válido.')
  const { error } = await supabase.rpc('rpc_marcar_comunicado_personal_leido', { p_comunicado_id: id })
  if (error) throw new SupabaseRequestError(error)
}
