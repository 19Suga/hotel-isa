import { describe, expect, it } from 'vitest'
import { isRpcAuthorizationError, rpcFailureMessage, SupabaseRequestError } from '../repositories/rpcError'

describe('errores de RPC', () => {
  it('conserva código, mensaje y metadatos de Supabase', () => {
    const original = { code: '42501', message: 'denegado', details: 'detalle', hint: 'pista', status: 403 }
    const error = new SupabaseRequestError(original)

    expect(error).toMatchObject(original)
    expect(error.originalError).toBe(original)
  })

  it('distingue autorización de otros errores de consulta', () => {
    expect(isRpcAuthorizationError({ code: '42501', message: 'denegado' })).toBe(true)
    expect(isRpcAuthorizationError({ code: 'PGRST000', message: 'fallo de consulta' })).toBe(false)
    expect(rpcFailureMessage({ code: '42501' }, 'Error de consulta')).toContain('no está autorizada')
    expect(rpcFailureMessage({ code: 'PGRST000' }, 'Error de consulta')).toBe('Error de consulta')
  })
})
