import { describe, expect, it, vi } from 'vitest'
import { guardarFotoYRecargarPerfil } from '../perfilFoto'

describe('guardarFotoYRecargarPerfil', () => {
  it('conserva la URL cuando la lectura posterior falla', async () => {
    const guardarFoto = vi.fn().mockResolvedValue('https://hotel.test/avatar.jpg')
    const recargarPerfil = vi.fn().mockResolvedValue({ exitoso: false, perfil: null })

    const resultado = await guardarFotoYRecargarPerfil(guardarFoto, recargarPerfil)

    expect(resultado).toEqual({
      exitoso: false,
      perfil: null,
      fotoUrl: 'https://hotel.test/avatar.jpg',
    })
    expect(guardarFoto).toHaveBeenCalledOnce()
    expect(recargarPerfil).toHaveBeenCalledOnce()
  })

  it('devuelve el perfil actualizado cuando la lectura posterior tiene éxito', async () => {
    const perfil = { usuario_id: 'user-1', foto_url: 'https://hotel.test/avatar.jpg' }
    const guardarFoto = vi.fn().mockResolvedValue(perfil.foto_url)
    const recargarPerfil = vi.fn().mockResolvedValue({ exitoso: true, perfil })

    await expect(guardarFotoYRecargarPerfil(guardarFoto, recargarPerfil)).resolves.toEqual({
      exitoso: true,
      perfil,
      fotoUrl: perfil.foto_url,
    })
  })

  it('propaga el fallo de escritura sin intentar recargar el perfil', async () => {
    const error = new Error('Falló la escritura')
    const guardarFoto = vi.fn().mockRejectedValue(error)
    const recargarPerfil = vi.fn()

    await expect(guardarFotoYRecargarPerfil(guardarFoto, recargarPerfil)).rejects.toBe(error)
    expect(recargarPerfil).not.toHaveBeenCalled()
  })
})
