import { describe, expect, it } from 'vitest'
import { calcularDevolucionSimulada60, calcularResumenFinancieroReserva } from '../resumenFinancieroReserva'

describe('resumen de pagos simulados de una reserva', () => {
  it('cuenta aprobados como recibidos, resta devoluciones aprobadas y excluye pendientes/rechazados', () => {
    const resumen = calcularResumenFinancieroReserva([
      { monto: 50, estado: 'aprobado', tipo_pago: 'anticipo' },
      { monto: 20.25, estado: 'aprobado', tipo_pago: 'saldo' },
      { monto: 12, estado: 'aprobado', tipo_pago: 'reembolso' },
      { monto: 30, estado: 'pendiente', tipo_pago: 'saldo' },
      { monto: 9, estado: 'rechazado', tipo_pago: 'saldo' },
    ], 100)

    expect(resumen).toEqual({
      totalRecibido: 70.25,
      totalDevuelto: 12,
      netoRecibido: 58.25,
      saldoPendiente: 41.75,
      totalPagosPendientes: 30,
    })
  })

  it('calcula anticipo y saldo con importes de centavos sin sumar pagos pendientes', () => {
    const resumen = calcularResumenFinancieroReserva([
      { monto: '5.01', estado: 'aprobado', tipo_pago: 'anticipo' },
      { monto: '4.99', estado: 'pendiente', tipo_pago: 'saldo' },
    ], 10.01)
    expect(resumen.totalRecibido).toBe(5.01)
    expect(resumen.saldoPendiente).toBe(5)
    expect(resumen.totalPagosPendientes).toBe(4.99)
  })

  it.each([[100, 60], [10.01, 6.01], [0.01, 0.01], [0, 0]])(
    'calcula la devolucion simulada del 60%% sobre %s', (pagado, esperado) => {
      expect(calcularDevolucionSimulada60(pagado)).toBe(esperado)
    },
  )
})
