import { describe, expect, it } from 'vitest'
import { calcularAnticipoReserva, cumpleAnticipoReserva, esImporteMonetarioValido, redondearImporte } from '../depositoReserva'

describe('anticipo de reserva', () => {
  it.each([
    [100, 50],
    [100.01, 50.01],
    [100.02, 50.01],
    [10.01, 5.01],
    [0.01, 0.01],
    [0, 0],
  ])('calcula el 50%% de %s con redondeo monetario', (total, esperado) => {
    expect(calcularAnticipoReserva(total)).toBe(esperado)
  })

  it('acepta solo cuando el importe pagado alcanza el anticipo redondeado', () => {
    expect(cumpleAnticipoReserva(100.01, 50)).toBe(false)
    expect(cumpleAnticipoReserva(100.01, 50.01)).toBe(true)
  })

  it('normaliza importes no válidos sin producir NaN', () => {
    expect(redondearImporte(Number.NaN)).toBe(0)
    expect(calcularAnticipoReserva(-10)).toBe(0)
  })

  it('acepta importes positivos con hasta dos decimales y rechaza precisión adicional', () => {
    expect(esImporteMonetarioValido(0.01)).toBe(true)
    expect(esImporteMonetarioValido(10)).toBe(true)
    expect(esImporteMonetarioValido(1.001)).toBe(false)
    expect(esImporteMonetarioValido(0)).toBe(false)
  })
})
