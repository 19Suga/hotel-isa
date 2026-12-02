import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../services/supabase'
import type { PerfilUsuario } from '../types'

interface AuthContextType {
  perfil: PerfilUsuario | null
  cargando: boolean
  cerrarSesion: () => Promise<void>
  recargarPerfil: () => Promise<PerfilUsuario | null>
  recargarPerfilConEstado: () => Promise<{ exitoso: boolean; perfil: PerfilUsuario | null }>
}

type ResultadoRecargaPerfil = { exitoso: boolean; perfil: PerfilUsuario | null }

const AuthContext = createContext<AuthContextType>({
  perfil: null,
  cargando: true,
  cerrarSesion: async () => {},
  recargarPerfil: async () => null,
  recargarPerfilConEstado: async () => ({ exitoso: false, perfil: null }),
})

async function registrarAuditoriaSesion(accion: 'acceso' | 'cierre_sesion') {
  try {
    await supabase.rpc('rpc_registrar_auditoria', {
      p_accion: accion,
      p_modulo: 'sistema',
      p_descripcion: accion === 'acceso' ? 'Inicio de sesión' : 'Solicitud de cierre de sesión',
      p_criticidad: 'baja',
    }).abortSignal(AbortSignal.timeout(3_000))
  } catch {
    // Una falla de auditoría no debe impedir autenticarse o cerrar sesión.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null)
  const [cargando, setCargando] = useState(true)
  const solicitudPerfil = useRef<{
    controlador: AbortController
    resultado: Promise<ResultadoRecargaPerfil>
  } | null>(null)

  const recargarPerfilConEstado = useCallback((): Promise<ResultadoRecargaPerfil> => {
    if (solicitudPerfil.current) return solicitudPerfil.current.resultado

    const controlador = new AbortController()
    const resultado = Promise.resolve().then(async () => {
      if (controlador.signal.aborted) return { exitoso: false, perfil: null }
      let resultadoPerfil: ResultadoRecargaPerfil
      try {
        const { data, error } = await supabase.rpc('rpc_mi_perfil').abortSignal(controlador.signal)
        if (error) {
          resultadoPerfil = { exitoso: false, perfil: null }
        } else {
          resultadoPerfil = { exitoso: true, perfil: (data?.[0] as PerfilUsuario | undefined) ?? null }
        }
      } catch {
        resultadoPerfil = { exitoso: false, perfil: null }
      }
      if (controlador.signal.aborted) return { exitoso: false, perfil: null }

      solicitudPerfil.current = null
      if (resultadoPerfil.exitoso) setPerfil(resultadoPerfil.perfil)
      setCargando(false)
      return resultadoPerfil
    })
    solicitudPerfil.current = { controlador, resultado }
    return resultado
  }, [])

  const recargarPerfil = useCallback(async () => {
    const resultado = await recargarPerfilConEstado()
    return resultado.exitoso ? resultado.perfil : null
  }, [recargarPerfilConEstado])

  useEffect(() => {
    let tareaSesion: ReturnType<typeof setTimeout> | undefined
    let usuarioSesion: string | undefined
    const cancelarSolicitudPerfil = () => {
      solicitudPerfil.current?.controlador.abort()
      solicitudPerfil.current = null
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento, sesion) => {
      clearTimeout(tareaSesion)

      const usuarioAnterior = usuarioSesion
      usuarioSesion = sesion?.user.id
      if (usuarioAnterior !== usuarioSesion || !sesion) {
        cancelarSolicitudPerfil()
        setPerfil(null)
      }
      if (!sesion) {
        setCargando(false)
        return
      }

      // Supabase finaliza el evento antes de ejecutar una consulta con la sesión.
      tareaSesion = setTimeout(() => {
        void recargarPerfil()
        if (evento === 'SIGNED_IN' && usuarioAnterior !== usuarioSesion) {
          void registrarAuditoriaSesion('acceso')
        }
      }, 0)
    })

    return () => {
      clearTimeout(tareaSesion)
      cancelarSolicitudPerfil()
      subscription.unsubscribe()
    }
  }, [recargarPerfil])

  const cerrarSesion = async () => {
    await registrarAuditoriaSesion('cierre_sesion')
    const { error } = await supabase.auth.signOut()
    if (error) throw new Error('No se pudo cerrar la sesión. Intenta de nuevo.')
  }

  return (
    <AuthContext.Provider value={{ perfil, cargando, cerrarSesion, recargarPerfil, recargarPerfilConEstado }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
