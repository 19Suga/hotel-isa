import { supabase } from '../../services/supabase'
import { fechaActualHotel } from '../../utils/vigenciaReserva'

export type HabitacionMuestra = { id: string; tipo_habitacion_id: string; numero: string }

export async function getHabitacionesParaVistaPrevia(tipos: { id: string; nombre: string }[]): Promise<HabitacionMuestra[]> {
  const { data, error } = await supabase
    .from('habitaciones')
    .select('id, tipo_habitacion_id, numero')
    .eq('disponible_online', true)

  if (!error && data?.length) return data

  const hoy = fechaActualHotel()
  const mañana = new Date(`${hoy}T00:00:00Z`)
  mañana.setUTCDate(mañana.getUTCDate() + 1)
  const { data: disponibles, error: errorDisponibles } = await supabase.rpc('rpc_habitaciones_disponibles', {
    p_fecha_entrada: hoy,
    p_fecha_salida: mañana.toISOString().slice(0, 10),
  })
  if (errorDisponibles) throw errorDisponibles

  const tipoPorNombre = new Map(tipos.map(tipo => [tipo.nombre, tipo.id]))
  return (disponibles ?? []).flatMap((hab: { habitacion_id?: string; id?: string; nombre_tipo: string; numero: string }) => {
    const id = hab.habitacion_id || hab.id
    const tipoId = tipoPorNombre.get(hab.nombre_tipo)
    return id && tipoId ? [{ id, tipo_habitacion_id: tipoId, numero: hab.numero }] : []
  })
}
