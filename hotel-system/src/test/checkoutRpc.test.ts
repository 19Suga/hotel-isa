import { describe, expect, it, vi } from 'vitest'
import { registrarCheckout } from '../repositories/hotelRepository'
import { supabase } from '../services/supabase'

vi.mock('../services/supabase', () => ({ supabase: { rpc: vi.fn() } }))

describe('contrato RPC del check-out web', () => {
  it('usa la función desplegada y explica cuando no está disponible', async () => {
    vi.mocked(supabase.rpc).mockResolvedValueOnce({
      data: null,
      error: { code: 'PGRST202', message: 'Could not find the function in the schema cache' },
    } as never)

    await expect(registrarCheckout({ reservaId: 'reserva-1', checkinId: 'checkin-1' }))
      .rejects.toThrow(/función de check-out no está disponible/)
    expect(supabase.rpc).toHaveBeenCalledOnce()
    expect(supabase.rpc).toHaveBeenCalledWith('rpc_registrar_checkout', {
      p_reserva_id: 'reserva-1', p_checkin_id: 'checkin-1',
      p_cargos_extra: 0, p_descuento: 0, p_observaciones: null,
    })
  })
})
