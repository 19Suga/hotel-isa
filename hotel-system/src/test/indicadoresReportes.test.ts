import { describe, expect, it } from 'vitest'
import { calcularIndicadoresFinancieros, obtenerIngresoNetoPorMes } from '../utils/indicadoresReportes'

const pagos = [
  { reserva_id: 'r1', monto: 300, estado: 'aprobado', tipo_pago: 'anticipo', fecha_pago: '2026-11-03' },
  { reserva_id: 'r1', monto: 50, estado: 'aprobado', tipo_pago: 'reembolso', fecha_pago: '2026-11-04' },
  { reserva_id: 'r2', monto: 200, estado: 'pendiente', tipo_pago: 'pago', fecha_pago: null },
  { reserva_id: 'r2', monto: 900, estado: 'rechazado', tipo_pago: 'pago', fecha_pago: '2026-11-05' },
] as const

describe('indicadores administrativos financieros', () => {
  it('separa pagos recibidos, devoluciones, neto, pendientes y saldo estimado', () => {
    const resumen = calcularIndicadoresFinancieros([...pagos], [
      { id: 'r1', estado: 'confirmada', total_estimado: 500 },
      { id: 'r2', estado: 'en_estadia', total_estimado: 400 },
      { id: 'r3', estado: 'cancelada', total_estimado: 1000 },
    ], '2026-11-01')

    expect(resumen).toEqual({
      ingresosRecibidos: 300,
      devoluciones: 50,
      ingresosNetos: 250,
      pagosPendientes: 200,
      saldoPendienteActual: 650,
    })
  })

  it('no incluye pagos pendientes o rechazados en el ingreso mensual neto', () => {
    expect(obtenerIngresoNetoPorMes([...pagos], '2026-11')).toBe(250)
    expect(obtenerIngresoNetoPorMes([...pagos], '2026-10')).toBe(0)
  })
})
