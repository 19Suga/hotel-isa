import { describe, expect, it } from 'vitest'
import { fechaActualHotel, nochesEntreFechas, vigenciaReserva } from '../vigenciaReserva'

describe('Vigencia de las reservas del cliente', () => {
  const hoy = '2026-11-25'

  it.each(['pendiente', 'confirmada'])('clasifica una reserva %s pasada como no presentada', estado => {
    expect(vigenciaReserva(estado, '2026-11-24', hoy)).toEqual({
      vencida: true, vigente: false, estadoVisible: 'no_show',
      puedePreCheckin: false, puedeCancelar: false, puedeSolicitarCancelacion: false,
    })
  })

  it.each(['en_estadia', 'finalizada', 'cancelada', 'no_show'])('conserva el estado %s de una reserva histórica', estado => {
    expect(vigenciaReserva(estado, '2026-11-24', hoy).estadoVisible).toBe(estado)
  })

  it.each([
    ['2026-11-25', false, false],
    ['2026-11-26', false, true],
    ['2026-12-02', false, true],
    ['2026-12-03', true, false],
  ])('aplica el plazo de cancelación para la entrada %s', (entrada, directa, emergencia) => {
    const acciones = vigenciaReserva('confirmada', entrada, hoy)
    expect(acciones.puedeCancelar).toBe(directa)
    expect(acciones.puedeSolicitarCancelacion).toBe(emergencia)
    expect(acciones.puedePreCheckin).toBe(true)
  })

  it('cambia de día a medianoche en Bolivia, no a medianoche UTC', () => {
    expect(fechaActualHotel(new Date('2026-11-25T03:59:59Z'))).toBe('2026-11-24')
    expect(fechaActualHotel(new Date('2026-11-25T04:00:00Z'))).toBe(hoy)
  })

  it('calcula noches por fecha de calendario y rechaza fechas inválidas', () => {
    expect(nochesEntreFechas('2026-11-29', '2026-12-02')).toBe(3)
    expect(nochesEntreFechas('2026-02-30', '2026-03-02')).toBeNull()
    expect(vigenciaReserva('confirmada', '', hoy).puedePreCheckin).toBe(false)
  })
})
