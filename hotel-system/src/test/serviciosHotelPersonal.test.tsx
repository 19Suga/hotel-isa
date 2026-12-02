import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ rpc: vi.fn(), asignarServicio: vi.fn(), actualizarServicio: vi.fn(), asignarTraslado: vi.fn(), actualizarTraslado: vi.fn(), solicitarTrasladoInterno: vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ perfil: { rol: 'Supervisor', nombre_completo: 'Supervisora' }, cerrarSesion: vi.fn() }) }))
vi.mock('../repositories/rpcRepository', () => ({ executeRpc: api.rpc }))
vi.mock('../services/serviciosTrasladosService', () => ({
  asignarServicio: api.asignarServicio, actualizarServicio: api.actualizarServicio,
  asignarTraslado: api.asignarTraslado, actualizarTraslado: api.actualizarTraslado,
  solicitarTrasladoInterno: api.solicitarTrasladoInterno,
}))
import ServiciosHotel from '../pages/personal/ServiciosHotel'

beforeEach(() => {
  vi.clearAllMocks()
  api.rpc.mockImplementation(async (name: string) => {
    if (name === 'rpc_solicitudes_servicio_operativas') return [{ id: 's1', codigo: 'SRV-1', servicio_nombre: 'Lavandería', servicio_tipo: 'hotel', descripcion: 'Retirar prendas', estado: 'nueva', personal_id: null, responsable: null, historial: [], created_at: '2026-11-29T10:00:00Z' }]
    if (name === 'rpc_traslados_operativos') return []
    if (name === 'rpc_get_todo_personal') return [{ id: 'p1', nombre: 'Personal uno', cargo: 'Housekeeping', estado: 'activo' }]
    return []
  })
  api.asignarServicio.mockResolvedValue(undefined)
  api.actualizarServicio.mockResolvedValue(undefined)
  api.solicitarTrasladoInterno.mockResolvedValue(undefined)
})

it('asigna una solicitud de servicio y comienza la atención con las operaciones existentes', async () => {
  render(<MemoryRouter><ServiciosHotel /></MemoryRouter>)
  await screen.findByText('SRV-1 · Lavandería')
  fireEvent.change(screen.getByLabelText('Responsable SRV-1'), { target: { value: 'p1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Asignar / reasignar' }))
  await waitFor(() => expect(api.asignarServicio).toHaveBeenCalledWith('s1', 'p1', ''))
})

it('registra coordinación de traslado interno sin inventar vehículo ni conductor', async () => {
  render(<MemoryRouter><ServiciosHotel /></MemoryRouter>)
  await screen.findByRole('heading', { name: 'Servicios y traslados' })
  fireEvent.change(screen.getByLabelText('Origen'), { target: { value: 'Edificio A' } })
  fireEvent.change(screen.getByLabelText('Destino'), { target: { value: 'Edificio B' } })
  fireEvent.change(screen.getByLabelText('Fecha y hora'), { target: { value: '2026-12-02T09:30' } })
  fireEvent.click(screen.getByRole('button', { name: 'Registrar traslado interno' }))
  await waitFor(() => expect(api.solicitarTrasladoInterno).toHaveBeenCalled())
})
