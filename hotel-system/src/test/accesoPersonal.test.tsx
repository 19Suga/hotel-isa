import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth } from '../context/AuthContext'
import ProtectedRoute from '../routes/ProtectedRoute'
import { MODULOS_PERSONAL, puedeAcceder } from '../routes/modulosPersonal'
import Buzon from '../pages/personal/Buzon'
import { descargarComprobante } from '../services/buzonService'
import type { RolUsuario } from '../types'

const supabaseMock = vi.hoisted(() => ({
  rpc: vi.fn(),
  onAuthStateChange: vi.fn(),
  createSignedUrl: vi.fn(),
}))

vi.mock('../services/supabase', () => ({
  supabase: {
    auth: { onAuthStateChange: supabaseMock.onAuthStateChange }, rpc: supabaseMock.rpc,
    storage: { from: () => ({ createSignedUrl: supabaseMock.createSignedUrl }) },
  },
}))

vi.mock('../services/buzonService', async importOriginal => {
  const servicio = await importOriginal<typeof import('../services/buzonService')>()
  return {
    ...servicio,
    obtenerMensajesBuzon: async () => [
      {
        id: 'mensaje-prueba', asunto: 'Solicitud de emergencia', mensaje: 'Motivo de prueba',
        tipo: 'otro', estado: 'nuevo', created_at: '2026-11-25T12:00:00Z',
        comprobante_ruta: 'comprobantes/prueba/archivo.pdf',
      },
      { id: 'llegada-pendiente', asunto: 'Aviso de llegada nuevo', categoria: 'llegada', tipo: 'consulta', estado: 'nuevo', created_at: '2026-11-25T12:00:00Z' },
      { id: 'llegada-atendida', asunto: 'Aviso de llegada atendido', categoria: 'llegada', tipo: 'consulta', estado: 'cerrado', created_at: '2026-11-25T12:00:00Z' },
    ],
  }
})

let emitirSesion: (evento: AuthChangeEvent, sesion: Session | null) => void
const sesion = { user: { id: 'usuario-de-prueba' } } as Session

beforeEach(() => {
  supabaseMock.rpc.mockReset()
  supabaseMock.createSignedUrl.mockReset()
  supabaseMock.onAuthStateChange.mockImplementation(callback => {
    emitirSesion = callback
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
})

afterEach(() => vi.unstubAllGlobals())

describe('Descarga del comprobante privado', () => {
  const ruta = 'comprobantes/prueba/archivo.pdf'

  it('rechaza descargar desde una página servida sin seguridad', async () => {
    vi.stubGlobal('isSecureContext', false)
    await expect(descargarComprobante(ruta, new AbortController().signal)).rejects.toThrow('Abre el hotel por HTTPS')
    expect(supabaseMock.createSignedUrl).not.toHaveBeenCalled()
  })

  it('rechaza una URL de Storage con HTTP', async () => {
    vi.stubGlobal('isSecureContext', true)
    supabaseMock.createSignedUrl.mockResolvedValue({ data: { signedUrl: 'http://archivos.example.com/archivo.pdf' }, error: null })
    const fetchArchivo = vi.fn()
    vi.stubGlobal('fetch', fetchArchivo)

    await expect(descargarComprobante(ruta, new AbortController().signal)).rejects.toThrow('El servidor de archivos debe usar HTTPS')
    expect(fetchArchivo).not.toHaveBeenCalled()
  })

  it('obtiene el archivo firmado por HTTPS sin cachear ni seguir redirecciones', async () => {
    vi.stubGlobal('isSecureContext', true)
    const url = 'https://archivos.example.com/archivo.pdf?token=temporal'
    const archivo = new Blob(['%PDF-1.7'], { type: 'application/pdf' })
    supabaseMock.createSignedUrl.mockResolvedValue({ data: { signedUrl: url }, error: null })
    const fetchArchivo = vi.fn().mockResolvedValue({ ok: true, blob: async () => archivo })
    vi.stubGlobal('fetch', fetchArchivo)
    const { signal } = new AbortController()

    await expect(descargarComprobante(ruta, signal)).resolves.toBe(archivo)
    expect(supabaseMock.createSignedUrl).toHaveBeenCalledWith(ruta, 60)
    expect(fetchArchivo).toHaveBeenCalledWith(new URL(url), { cache: 'no-store', redirect: 'error', signal })
  })
})

type ModuloProbado = keyof typeof MODULOS_PERSONAL

function abrirModulo(modulo: ModuloProbado) {
  const { ruta, roles } = MODULOS_PERSONAL[modulo]
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path={ruta} element={<ProtectedRoute rolesPermitidos={roles}>Módulo abierto</ProtectedRoute>} />
          <Route path="/no-autorizado" element={<p>Acceso denegado</p>} />
          <Route path="/login" element={<p>Página de inicio de sesión</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('Acceso al personal web', () => {
  it('redirige al inicio de sesión al abrir una ruta sin sesión', async () => {
    abrirModulo('auditoria')
    act(() => emitirSesion('INITIAL_SESSION', null))
    expect(await screen.findByText('Página de inicio de sesión')).toBeVisible()
    expect(supabaseMock.rpc).not.toHaveBeenCalled()
  })

  const accesos: Array<[ModuloProbado, RolUsuario, string]> = [
    ['auditoria', 'Supervisor', 'Acceso denegado'],
    ['auditoria', 'Administrador', 'Módulo abierto'],
    ['turnos', 'Recepcionista', 'Acceso denegado'],
    ['incidencias', 'Mantenimiento', 'Acceso denegado'],
    ['pagos', 'Caja', 'Módulo abierto'],
    ['pagos', 'Cliente', 'Acceso denegado'],
    ['pagos', 'Supervisor', 'Acceso denegado'],
    ['checkin', 'Supervisor', 'Acceso denegado'],
    ['clientes', 'Supervisor', 'Acceso denegado'],
    ['buzon', 'Recepcionista', 'Módulo abierto'],
    ['buzon', 'Supervisor', 'Módulo abierto'],
    ['turnos', 'Supervisor', 'Módulo abierto'],
  ]

  it('limita el menú de Supervisor a las secciones operativas', () => {
    const modulosPermitidos = Object.entries(MODULOS_PERSONAL)
      .filter(([, modulo]) => puedeAcceder(modulo.roles, 'Supervisor'))
      .map(([nombre]) => nombre)

    expect(modulosPermitidos).toEqual(['dashboard', 'housekeeping', 'incidencias', 'servicios', 'mantenimiento', 'inventario', 'buzon', 'turnos'])
  })

  it.each([['Supervisor', false], ['Recepcionista', true]] as const)(
    'adecua las acciones del Buzón para %s', async (rol, puedeResponder) => {
      supabaseMock.rpc.mockReturnValue({ abortSignal: async () => ({ data: [{ rol }], error: null }) })
      render(<AuthProvider><MemoryRouter><Buzon /></MemoryRouter></AuthProvider>)
      act(() => emitirSesion('INITIAL_SESSION', sesion))
      fireEvent.click(await screen.findByRole('button', { name: /Solicitud de emergencia/ }))

      await waitFor(() => expect(screen.getByRole('button', { name: 'Descargar comprobante' })).toBeVisible())
      const guardar = screen.queryByRole('button', { name: 'Guardar respuesta' })
      if (puedeResponder) expect(guardar).toBeVisible()
      else expect(guardar).not.toBeInTheDocument()
    },
  )

  it('muestra solo las llegadas pendientes al entrar desde el panel de Supervisor', async () => {
    supabaseMock.rpc.mockReturnValue({ abortSignal: async () => ({ data: [{ rol: 'Supervisor' }], error: null }) })
    render(<AuthProvider><MemoryRouter initialEntries={['/personal/buzon?pendientes=llegada']}><Buzon /></MemoryRouter></AuthProvider>)
    act(() => emitirSesion('INITIAL_SESSION', sesion))

    await waitFor(() => expect(screen.getByRole('button', { name: /Aviso de llegada nuevo/ })).toBeVisible())
    expect(screen.queryByRole('button', { name: /Aviso de llegada atendido/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Solicitud de emergencia/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Quitar filtro de llegadas pendientes' }))
    expect(screen.getByRole('button', { name: /Aviso de llegada atendido/ })).toBeVisible()
  })

  it.each(accesos)('%s con el rol %s muestra %s', async (modulo, rol, resultado) => {
    supabaseMock.rpc.mockReturnValue({ abortSignal: async () => ({ data: [{ rol }], error: null }) })
    abrirModulo(modulo)
    act(() => {
      emitirSesion('INITIAL_SESSION', sesion)
      expect(supabaseMock.rpc).not.toHaveBeenCalled()
    })
    expect(await screen.findByText(resultado)).toBeVisible()
  })

  it('ignora un perfil que llega después de cerrar la sesión', async () => {
    type RespuestaPerfil = { data: Array<{ rol: RolUsuario }>; error: null }
    let responderPerfil: (respuesta: RespuestaPerfil) => void = () => {}
    const respuesta = new Promise<RespuestaPerfil>(resolve => { responderPerfil = resolve })
    const consultarPerfil = vi.fn(() => respuesta)
    supabaseMock.rpc.mockReturnValue({ abortSignal: consultarPerfil })

    function EstadoSesion() {
      const { perfil, cargando } = useAuth()
      return <p>{cargando ? 'Cargando' : perfil?.rol ?? 'Sesión cerrada'}</p>
    }

    render(<AuthProvider><EstadoSesion /></AuthProvider>)
    act(() => emitirSesion('INITIAL_SESSION', sesion))
    await waitFor(() => expect(consultarPerfil).toHaveBeenCalled())
    act(() => emitirSesion('SIGNED_OUT', null))
    await act(async () => responderPerfil({ data: [{ rol: 'Administrador' }], error: null }))

    expect(screen.getByText('Sesión cerrada')).toBeVisible()
  })
})
