import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('../repositories/rpcRepository', () => ({ executeRpc: rpc }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ perfil: { rol: 'Administrador', nombre_completo: 'Admin' }, cerrarSesion: vi.fn() }) }))

import Anuncios from '../pages/personal/Anuncios'

beforeEach(() => {
  vi.clearAllMocks()
  rpc.mockImplementation(async (name: string) => {
    if (name === 'rpc_comunicados_personal_admin') return [{ id: 'c-1', titulo: 'Cambio de turno', mensaje: 'Revisar la programación semanal.', audiencia: 'todo_personal', fecha_expiracion: null, archivado: false, created_at: '2026-11-29T10:00:00Z', leidos: 2, destinatarios: 8 }]
    if (name === 'rpc_get_empleados_detalle') return [{ id: 'p-1', nombre: 'Ana', area: 'Recepción', rol: 'Recepcionista' }]
    if (name === 'rpc_destinatarios_comunicado_personal') return [{ personal_id: 'p-1', nombre: 'Ana', area: 'Recepción', rol: 'Recepcionista', leido: false, leido_en: null }]
    return undefined
  })
})

it('muestra el histórico interno y consulta la lectura del destinatario sin usar el catálogo de huéspedes', async () => {
  render(<MemoryRouter><Anuncios /></MemoryRouter>)
  expect(await screen.findByText('Cambio de turno')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Consultar destinatarios y lectura' }))
  expect(await screen.findByText(/Ana · Recepción · Sin leer/)).toBeTruthy()
  expect(rpc).toHaveBeenCalledWith('rpc_comunicados_personal_admin')
})

it('publica por audiencia de área con la operación interna', async () => {
  render(<MemoryRouter><Anuncios /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Instrucción de recepción' } })
  fireEvent.change(screen.getByLabelText('Mensaje'), { target: { value: 'Completar la revisión de habitaciones del turno.' } })
  fireEvent.change(screen.getByLabelText('Destinatarios'), { target: { value: 'area' } })
  fireEvent.change(await screen.findByLabelText('Área'), { target: { value: 'Recepción' } })
  fireEvent.click(screen.getByRole('button', { name: 'Publicar comunicado' }))
  await waitFor(() => expect(rpc).toHaveBeenCalledWith('rpc_crear_comunicado_personal', {
    p_titulo: 'Instrucción de recepción', p_mensaje: 'Completar la revisión de habitaciones del turno.',
    p_audiencia: 'area', p_rol: null, p_area: 'Recepción', p_personal_ids: [], p_fecha_expiracion: null,
  }))
})
