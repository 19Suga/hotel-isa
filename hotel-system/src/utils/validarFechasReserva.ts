export type ResultadoFechasReserva = {
  validas: boolean
  noches: number
  error?: string
}

function parsearFechaLocal(fecha: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return null
  const [anio, mes, dia] = fecha.split('-').map(Number)
  const fechaUtc = Date.UTC(anio, mes - 1, dia)
  const comprobacion = new Date(fechaUtc)
  if (comprobacion.getUTCFullYear() !== anio || comprobacion.getUTCMonth() !== mes - 1 || comprobacion.getUTCDate() !== dia) return null
  return fechaUtc
}

function hoyLocalUtc(): number {
  const hoy = new Date()
  return Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
}

export function validarFechasReserva(entrada: string, salida: string): ResultadoFechasReserva {
  const entradaUtc = parsearFechaLocal(entrada)
  const salidaUtc = parsearFechaLocal(salida)
  if (entradaUtc === null || salidaUtc === null) {
    return { validas: false, noches: 0, error: 'Ingresa fechas válidas para la estadía.' }
  }
  if (entradaUtc < hoyLocalUtc()) {
    return { validas: false, noches: 0, error: 'La fecha de entrada no puede ser pasada.' }
  }
  if (salidaUtc <= entradaUtc) {
    return { validas: false, noches: 0, error: 'La fecha de salida debe ser posterior a la entrada.' }
  }
  return { validas: true, noches: (salidaUtc - entradaUtc) / 86_400_000 }
}
