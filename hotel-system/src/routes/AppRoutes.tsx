import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react'
import { MODULOS_PERSONAL } from './modulosPersonal'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ProtectedRoute from './ProtectedRoute'
import ChatbotWidget from '../components/ChatbotWidget'
import '../pages/cliente/temaEditorial.css'

// Auth
import Login from '../pages/auth/Login'
import Registro from '../pages/auth/Registro'
import RecuperarContrasenia from '../pages/auth/RecuperarContrasenia'

// Public
import LandingPage from '../pages/public/LandingPage'
import HabitacionesPublico from '../pages/public/HabitacionesPublico'

// Cliente
import InicioCliente from '../pages/cliente/InicioCliente'
import ReservarHabitacion from '../pages/cliente/ReservarHabitacion'
import FacturaCliente from '../pages/cliente/FacturaCliente'
import ServiciosCliente from '../pages/cliente/ServiciosCliente'

// Personal: se cargan bajo demanda cuando se visita la ruta
const Dashboard = lazy(() => import('../pages/personal/Dashboard'))
const Reservas = lazy(() => import('../pages/personal/Reservas'))
const Habitaciones = lazy(() => import('../pages/personal/Habitaciones'))
const Checkin = lazy(() => import('../pages/personal/Checkin'))
const Checkout = lazy(() => import('../pages/personal/Checkout'))
const Housekeeping = lazy(() => import('../pages/personal/Housekeeping'))
const Pagos = lazy(() => import('../pages/personal/Pagos'))
const Incidencias = lazy(() => import('../pages/personal/Incidencias'))
const ServiciosHotel = lazy(() => import('../pages/personal/ServiciosHotel'))
const MantenimientoInventario = lazy(() => import('../pages/personal/MantenimientoInventario'))
const Anuncios = lazy(() => import('../pages/personal/Anuncios'))
const Buzon = lazy(() => import('../pages/personal/Buzon'))
const Turnos = lazy(() => import('../pages/personal/Turnos'))
const Reportes = lazy(() => import('../pages/personal/Reportes'))
const Auditoria = lazy(() => import('../pages/personal/Auditoria'))
const Resenas = lazy(() => import('../pages/personal/Resenas'))
const Clientes = lazy(() => import('../pages/personal/Clientes'))

// General
import NoAutorizado from '../pages/NoAutorizado'

const PAGINAS_PERSONAL = {
  dashboard: Dashboard,
  reservas: Reservas,
  habitaciones: Habitaciones,
  checkin: Checkin,
  checkout: Checkout,
  housekeeping: Housekeeping,
  pagos: Pagos,
  incidencias: Incidencias,
  servicios: ServiciosHotel,
  mantenimiento: MantenimientoInventario,
  inventario: MantenimientoInventario,
  anuncios: Anuncios,
  buzon: Buzon,
  turnos: Turnos,
  reportes: Reportes,
  resenas: Resenas,
  clientes: Clientes,
  auditoria: Auditoria,
} satisfies Record<
  keyof typeof MODULOS_PERSONAL,
  LazyExoticComponent<ComponentType>
>

const AppRoutes = () => {
  const { perfil, cargando } = useAuth()

  if (cargando) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0c0c0e',
        }}
      >
        <p
          style={{
            color: 'rgba(240,236,228,0.3)',
            fontFamily: 'Montserrat, sans-serif',
            fontSize: '0.82rem',
            letterSpacing: '0.08em',
          }}
        >
          Cargando...
        </p>
      </div>
    )
  }

  const rutaInicial = () => {
    if (!perfil) return '/'
    if (perfil.rol === 'Cliente') return '/cliente/inicio'
    return '/personal/dashboard'
  }

  return (
    <BrowserRouter>
      <ChatbotWidget />

      <Suspense
        fallback={
          <div role="status" style={{ padding: 24 }}>
            Cargando módulo...
          </div>
        }
      >
        <Routes>
          {/* Redirige / según estado de sesión */}
          <Route
            path="/"
            element={
              perfil ? (
                <Navigate to={rutaInicial()} replace />
              ) : (
                <LandingPage />
              )
            }
          />

          {/* Páginas públicas — sin autenticación */}
          <Route
            path="/habitaciones"
            element={<HabitacionesPublico />}
          />

          {/* Auth */}
          <Route path="/login" element={<Login />} />
          <Route path="/registro" element={<Registro />} />
          <Route
            path="/recuperar-contrasenia"
            element={<RecuperarContrasenia />}
          />

          {/* Login de cliente (alias a /registro para flujo desde habitaciones) */}
          <Route path="/cliente/login" element={<Registro />} />

          <Route
            path="/no-autorizado"
            element={<NoAutorizado />}
          />

          {/* Cliente */}
          <Route
            path="/cliente/inicio"
            element={
              <ProtectedRoute rolesPermitidos={['Cliente']}>
                <InicioCliente />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cliente/reservar"
            element={
              <ProtectedRoute rolesPermitidos={['Cliente']}>
                <ReservarHabitacion />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cliente/factura/:reservaId"
            element={
              <ProtectedRoute rolesPermitidos={['Cliente']}>
                <FacturaCliente />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cliente/servicios"
            element={
              <ProtectedRoute rolesPermitidos={['Cliente']}>
                <ServiciosCliente />
              </ProtectedRoute>
            }
          />

          {/* Personal */}
          {(Object.keys(MODULOS_PERSONAL) as (keyof typeof MODULOS_PERSONAL)[]).map(
            modulo => {
              const { ruta, roles } = MODULOS_PERSONAL[modulo]
              const Pagina = PAGINAS_PERSONAL[modulo]

              return (
                <Route
                  key={ruta}
                  path={ruta}
                  element={
                    <ProtectedRoute rolesPermitidos={roles}>
                      <Pagina />
                    </ProtectedRoute>
                  }
                />
              )
            },
          )}

          {/* Fallback */}
          <Route
            path="*"
            element={<Navigate to={rutaInicial()} replace />}
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default AppRoutes