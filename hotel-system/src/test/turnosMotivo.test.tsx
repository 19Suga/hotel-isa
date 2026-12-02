import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Turnos from '../pages/personal/Turnos'

const mocks = vi.hoisted(() => ({ executeRpc: vi.fn() }))

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ perfil: { rol: 'Administrador' } }),
}))

vi.mock('../components/PersonalLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}))

vi.mock('../repositories/rpcRepository', () => ({ executeRpc: mocks.executeRpc }))

describe('motivos de solicitudes de vacaciones en Turnos', () => {
  beforeEach(() => {
    mocks.executeRpc.mockImplementation(async (nombre: string) => {
      if (nombre === 'rpc_get_resumen_turnos') {
        return { total_empleados: 0, en_turno: 0, ausentes_hoy: 0, vacaciones: 0, horas_hoy: 0, programados_hoy: 0, pendientes_vacacion: 0, proximos_cambios: [] }
      }
      if (nombre === 'rpc_get_turnos_definicion' || nombre === 'rpc_get_todo_personal' || nombre === 'rpc_get_alertas_cobertura') return []
      if (nombre === 'rpc_get_solicitudes_vacacion') {
        return [{ id: 'solicitud-1', personal_id: 'personal-1', nombre: 'Persona', cargo: 'Empleado', tipo: 'vacaciones', fecha_inicio: '2026-12-01', fecha_fin: '2026-12-02', motivo: null, estado: 'pendiente', dias: 2, created_at: '2026-11-29T00:00:00Z' }]
      }
      return []
    })
  })

  it('muestra la etiqueta neutral cuando el motivo es null', async () => {
    render(<Turnos />)

    fireEvent.click(await screen.findByRole('button', { name: 'Vacaciones' }))

    await screen.findByText('Persona')
    expect(document.body).toHaveTextContent('Motivo no disponible')
  })
})
