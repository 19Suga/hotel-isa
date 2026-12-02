import { calcularResumenFinancieroReserva, type MovimientoPago } from './resumenFinancieroReserva'

export type PagoReporte = MovimientoPago & {
  reserva_id: string | null
  fecha_pago: string | null
}

export type ReservaReporteFinanciero = {
  id: string
  total_estimado: number
  estado: string
}

export function calcularIndicadoresFinancieros(
  pagos: PagoReporte[],
  reservas: ReservaReporteFinanciero[],
  fechaInicio: string,
) {
  const delPeriodo = pagos.filter(pago => Boolean(pago.fecha_pago && pago.fecha_pago >= fechaInicio))
  const recibidos = delPeriodo
    .filter(pago => pago.estado === 'aprobado' && pago.tipo_pago?.trim().toLowerCase() !== 'reembolso')
    .reduce((total, pago) => total + Number(pago.monto || 0), 0)
  const devoluciones = delPeriodo
    .filter(pago => pago.estado === 'aprobado' && pago.tipo_pago?.trim().toLowerCase() === 'reembolso')
    .reduce((total, pago) => total + Number(pago.monto || 0), 0)
  const pagosPendientes = pagos
    .filter(pago => pago.estado === 'pendiente')
    .reduce((total, pago) => total + Number(pago.monto || 0), 0)

  const pagosPorReserva = new Map<string, PagoReporte[]>()
  for (const pago of pagos) {
    if (!pago.reserva_id) continue
    const lista = pagosPorReserva.get(pago.reserva_id) ?? []
    lista.push(pago)
    pagosPorReserva.set(pago.reserva_id, lista)
  }
  const saldoPendienteActual = reservas.filter(reserva => reserva.estado !== 'cancelada').reduce((total, reserva) => {
    const resumen = calcularResumenFinancieroReserva(pagosPorReserva.get(reserva.id) ?? [], reserva.total_estimado)
    return total + resumen.saldoPendiente
  }, 0)

  return {
    ingresosRecibidos: recibidos,
    devoluciones,
    ingresosNetos: recibidos - devoluciones,
    pagosPendientes,
    saldoPendienteActual,
  }
}

export function obtenerIngresoNetoPorMes(pagos: PagoReporte[], mes: string): number {
  return pagos
    .filter(pago => pago.estado === 'aprobado' && pago.fecha_pago?.slice(0, 7) === mes)
    .reduce((neto, pago) => {
      const monto = Number(pago.monto || 0)
      return neto + (pago.tipo_pago?.trim().toLowerCase() === 'reembolso' ? -monto : monto)
    }, 0)
}
