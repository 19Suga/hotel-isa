import { describe, expect, it } from 'vitest'
import { validarFechasReserva } from '../validarFechasReserva'

describe('validarFechasReserva al modificar rangos', () => {
  it('rechaza fechas malformadas o inexistentes', () => {
    expect(validarFechasReserva('2026-02-30', '2026-03-02').validas).toBe(false)
    expect(validarFechasReserva('26/11/2026', '2026-11-28').validas).toBe(false)
  })

  it('rechaza una entrada pasada', () => {
    const resultado = validarFechasReserva('2000-01-01', '2000-01-02')
    expect(resultado.validas).toBe(false)
    expect(resultado.error).toContain('no puede ser pasada')
  })

  it('requiere que la salida sea posterior a la entrada', () => {
    expect(validarFechasReserva('2099-06-10', '2099-06-10').validas).toBe(false)
    expect(validarFechasReserva('2099-06-11', '2099-06-10').validas).toBe(false)
  })

  it('acepta un rango futuro válido y calcula las noches', () => {
    expect(validarFechasReserva('2099-06-10', '2099-06-13')).toEqual({ validas: true, noches: 3 })
  })
})
