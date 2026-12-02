import { redondearImporte } from './depositoReserva'

export type MovimientoPago = {
  monto: number | string | null
  estado: string | null
  tipo_pago: string | null
}

function centavosDe(monto: number | string | null): number {
  const valor = Number(monto)
  return Number.isFinite(valor) && valor > 0 ? Math.round((valor + Number.EPSILON) * 100) : 0
}

export function calcularResumenFinancieroReserva(pagos: MovimientoPago[], totalReserva: number) {
  let recibidos = 0
  let devueltos = 0
  let pendientes = 0

  for (const pago of pagos) {
    const estado = (pago.estado ?? '').trim().toLowerCase()
    const tipo = (pago.tipo_pago ?? '').trim().toLowerCase()
    const monto = centavosDe(pago.monto)
    if (estado === 'aprobado') {
      if (tipo === 'reembolso') devueltos += monto
      else recibidos += monto
    } else if (estado === 'pendiente') {
      pendientes += monto
    }
  }

  const totalRecibido = recibidos / 100
  const totalDevuelto = devueltos / 100
  const netoRecibido = redondearImporte(totalRecibido - totalDevuelto)
  const saldoPendiente = redondearImporte(Math.max(0, Number(totalReserva) - netoRecibido))

  return {
    totalRecibido,
    totalDevuelto,
    netoRecibido,
    saldoPendiente,
    totalPagosPendientes: pendientes / 100,
  }
}

export function calcularDevolucionSimulada60(totalPagado: number): number {
  const pagadoEnCentavos = centavosDe(totalPagado)
  return Math.round(pagadoEnCentavos * 0.6) / 100
}
