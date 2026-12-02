import type { RolUsuario } from '../types'

type RolPersonal = Exclude<RolUsuario, 'Cliente'>

const ROLES_PERSONAL: readonly RolPersonal[] = [
  'Administrador', 'Recepcionista', 'Housekeeping', 'Caja', 'Supervisor',
  'Seguridad', 'Mantenimiento', 'Cocinero', 'Mesero', 'Lavandería', 'Gerente', 'Empleado',
]
export const ROLES_ADMINISTRACION = ['Administrador'] as const
export const ROLES_SUPERVISION_OPERATIVA = ['Administrador', 'Supervisor'] as const
export const ROLES_RECEPCION = ['Administrador', 'Recepcionista'] as const
const ROLES_CAJA = [...ROLES_RECEPCION, 'Caja'] as const
const ROLES_LIMPIEZA = [...ROLES_SUPERVISION_OPERATIVA, 'Housekeeping'] as const

export const SECCIONES_PERSONAL = ['Principal', 'Operaciones', 'Administración'] as const

type ModuloPersonal = {
  ruta: `/personal/${string}`
  label: string
  icono: string
  seccion: (typeof SECCIONES_PERSONAL)[number]
  roles: readonly RolPersonal[]
}

export const MODULOS_PERSONAL = {
  dashboard: { ruta: '/personal/dashboard', label: 'Dashboard', icono: '⊞', seccion: 'Principal', roles: ROLES_PERSONAL },
  reservas: { ruta: '/personal/reservas', label: 'Reservas', icono: '📅', seccion: 'Operaciones', roles: ROLES_RECEPCION },
  habitaciones: { ruta: '/personal/habitaciones', label: 'Habitaciones', icono: '🛏', seccion: 'Operaciones', roles: ROLES_RECEPCION },
  checkin: { ruta: '/personal/checkin', label: 'Check-in', icono: '✓', seccion: 'Operaciones', roles: ROLES_RECEPCION },
  checkout: { ruta: '/personal/checkout', label: 'Check-out', icono: '↗', seccion: 'Operaciones', roles: ROLES_CAJA },
  housekeeping: { ruta: '/personal/housekeeping', label: 'Housekeeping', icono: '🧹', seccion: 'Operaciones', roles: ROLES_LIMPIEZA },
  pagos: { ruta: '/personal/pagos', label: 'Pagos', icono: '💳', seccion: 'Operaciones', roles: ROLES_CAJA },
  incidencias: { ruta: '/personal/incidencias', label: 'Incidencias', icono: '⚠', seccion: 'Operaciones', roles: [...ROLES_LIMPIEZA, 'Recepcionista'] },
  servicios: { ruta: '/personal/servicios', label: 'Servicios y traslados', icono: 'T', seccion: 'Operaciones', roles: [...ROLES_RECEPCION, 'Supervisor'] },
  mantenimiento: { ruta: '/personal/mantenimiento', label: 'Mantenimiento', icono: 'M', seccion: 'Operaciones', roles: [...ROLES_RECEPCION, 'Supervisor', 'Mantenimiento', 'Housekeeping', 'Gerente'] },
  inventario: { ruta: '/personal/inventario', label: 'Inventario', icono: 'I', seccion: 'Administración', roles: ['Administrador', 'Supervisor', 'Gerente', 'Mantenimiento', 'Housekeeping'] },
  anuncios: { ruta: '/personal/anuncios', label: 'Anuncios', icono: '📢', seccion: 'Administración', roles: ROLES_RECEPCION },
  buzon: { ruta: '/personal/buzon', label: 'Buzón', icono: '💬', seccion: 'Operaciones', roles: [...ROLES_RECEPCION, 'Supervisor'] },
  turnos: { ruta: '/personal/turnos', label: 'Turnos', icono: '🕐', seccion: 'Operaciones', roles: ROLES_SUPERVISION_OPERATIVA },
  reportes: { ruta: '/personal/reportes', label: 'Reportes', icono: '📊', seccion: 'Administración', roles: ROLES_ADMINISTRACION },
  resenas: { ruta: '/personal/resenas', label: 'Reseñas', icono: '⭐', seccion: 'Administración', roles: ROLES_ADMINISTRACION },
  clientes: { ruta: '/personal/clientes', label: 'Clientes', icono: '👥', seccion: 'Administración', roles: ROLES_ADMINISTRACION },
  auditoria: { ruta: '/personal/auditoria', label: 'Auditoría', icono: '📋', seccion: 'Administración', roles: ROLES_ADMINISTRACION },
} as const satisfies Record<string, ModuloPersonal>

export function puedeAcceder(rolesPermitidos: readonly RolUsuario[], rol?: RolUsuario) {
  return rol !== undefined && rolesPermitidos.includes(rol)
}
