export type EstadoIncidenciaMantenimiento = 'nueva' | 'asignada' | 'en_proceso' | 'pendiente' | 'resuelta' | 'cerrada'
export type TipoMovimientoInventario = 'entrada' | 'salida' | 'ajuste'

const TRANSICIONES: Record<EstadoIncidenciaMantenimiento, readonly EstadoIncidenciaMantenimiento[]> = {
  nueva: ['asignada', 'cerrada'],
  asignada: ['en_proceso', 'pendiente', 'cerrada'],
  en_proceso: ['pendiente', 'resuelta'],
  pendiente: ['en_proceso', 'resuelta'],
  resuelta: ['cerrada', 'en_proceso'],
  cerrada: [],
}

export function puedeCambiarEstadoMantenimiento(actual: string, siguiente: string) {
  return (TRANSICIONES[actual as EstadoIncidenciaMantenimiento] ?? []).includes(siguiente as EstadoIncidenciaMantenimiento)
}

export function validarMovimientoInventario(tipo: TipoMovimientoInventario, cantidad: number, stockActual: number, motivo: string) {
  if (!Number.isFinite(cantidad) || (tipo === 'ajuste' ? cantidad < 0 : cantidad <= 0)) return { valido: false, error: tipo === 'ajuste' ? 'El nuevo stock no puede ser negativo.' : 'La cantidad debe ser mayor que cero.' }
  if (!Number.isFinite(stockActual) || stockActual < 0) return { valido: false, error: 'El stock actual no es válido.' }
  if (tipo === 'salida' && cantidad > stockActual) return { valido: false, error: 'La salida supera el stock disponible.' }
  if (tipo === 'ajuste' && !motivo.trim()) return { valido: false, error: 'El ajuste requiere un motivo.' }
  return { valido: true, error: null }
}

export function validarConsumoMaterial(cantidad: number, stockDisponible: number, incidenciaId: string) {
  if (!incidenciaId.trim()) return { valido: false, error: 'Selecciona una avería.' }
  return validarMovimientoInventario('salida', cantidad, stockDisponible, 'Consumo de mantenimiento')
}

export function obtenerClaveOperacion(claves: Map<string, string>, intent: string, generar: () => string) {
  const existente = claves.get(intent)
  if (existente) return existente
  const nueva = generar()
  claves.set(intent, nueva)
  return nueva
}
