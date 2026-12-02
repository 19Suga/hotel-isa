import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { RolUsuario } from '../types'
import { puedeAcceder } from './modulosPersonal'

interface Props {
  children: ReactNode
  rolesPermitidos: readonly RolUsuario[]
}

export default function ProtectedRoute({ children, rolesPermitidos }: Props) {
  const { perfil, cargando } = useAuth()

  if (cargando) {
    return <p role="status">Cargando sesión…</p>
  }

  if (!perfil) {
    return <Navigate to="/login" replace />
  }

  if (!puedeAcceder(rolesPermitidos, perfil.rol)) {
    return <Navigate to="/no-autorizado" replace />
  }

  return <>{children}</>
}
