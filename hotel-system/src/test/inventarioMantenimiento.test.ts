import { describe, expect, it } from 'vitest'
import { obtenerClaveOperacion, puedeCambiarEstadoMantenimiento, validarConsumoMaterial, validarMovimientoInventario } from '../utils/inventarioMantenimiento'

describe('flujo de mantenimiento', () => {
  it('acepta transiciones operativas y rechaza saltos desde nueva/cerrada', () => {
    expect(puedeCambiarEstadoMantenimiento('nueva', 'asignada')).toBe(true)
    expect(puedeCambiarEstadoMantenimiento('nueva', 'resuelta')).toBe(false)
    expect(puedeCambiarEstadoMantenimiento('cerrada', 'en_proceso')).toBe(false)
  })
})

describe('movimientos de inventario', () => {
  it('valida entradas/salidas/ajustes sin saldo negativo y requiere motivo para ajuste', () => {
    expect(validarMovimientoInventario('entrada', 3, 2, '').valido).toBe(true)
    expect(validarMovimientoInventario('salida', 3, 2, '').valido).toBe(false)
    expect(validarMovimientoInventario('ajuste', 3, 2, '').valido).toBe(false)
    expect(validarMovimientoInventario('ajuste', 3, 2, 'conteo físico').valido).toBe(true)
    expect(validarMovimientoInventario('ajuste', 0, 2, 'conteo físico').valido).toBe(true)
  })
  it('vincula consumo de materiales a la avería y no permite consumo superior al stock', () => {
    expect(validarConsumoMaterial(2, 3, 'inc-1').valido).toBe(true)
    expect(validarConsumoMaterial(4, 3, 'inc-1').valido).toBe(false)
    expect(validarConsumoMaterial(1, 3, '').valido).toBe(false)
  })
  it('conserva la misma clave idempotente al reintentar una operación sin confirmación', () => {
    const keys = new Map<string,string>()
    const generate = () => 'operation-1'
    expect(obtenerClaveOperacion(keys,'salida:articulo:2',generate)).toBe('operation-1')
    expect(obtenerClaveOperacion(keys,'salida:articulo:2',()=> 'operation-2')).toBe('operation-1')
    expect(obtenerClaveOperacion(keys,'salida:articulo:3',()=> 'operation-3')).toBe('operation-3')
  })
})
