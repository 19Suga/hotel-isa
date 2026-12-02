const MS_POR_DIA = 86_400_000
const calendarioHotel = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/La_Paz', year: 'numeric', month: '2-digit', day: '2-digit',
})

export function fechaActualHotel(ahora = new Date()) {
  const partes = calendarioHotel.formatToParts(ahora)
  return ['year', 'month', 'day'].map(tipo => partes.find(parte => parte.type === tipo)?.value).join('-')
}

function diaCalendario(fecha: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return NaN
  const fechaUtc = new Date(`${fecha}T00:00:00Z`)
  return Number.isFinite(fechaUtc.valueOf()) && fechaUtc.toISOString().slice(0, 10) === fecha
    ? fechaUtc.valueOf() / MS_POR_DIA
    : NaN
}

export function vigenciaReserva(estado: string, entrada: string, hoy = fechaActualHotel()) {
  const diasHastaEntrada = diaCalendario(entrada) - diaCalendario(hoy)
  const sinIngreso = estado === 'pendiente' || estado === 'confirmada'
  const vencida = sinIngreso && diasHastaEntrada < 0
  const vigente = sinIngreso && diasHastaEntrada >= 0

  return {
    vencida,
    vigente,
    estadoVisible: vencida ? 'no_show' : estado,
    puedePreCheckin: vigente && estado === 'confirmada',
    puedeCancelar: vigente && diasHastaEntrada > 7,
    puedeSolicitarCancelacion: vigente && diasHastaEntrada >= 1 && diasHastaEntrada <= 7,
  }
}

export function nochesEntreFechas(entrada: string, salida: string) {
  const noches = diaCalendario(salida) - diaCalendario(entrada)
  return noches > 0 ? noches : null
}
