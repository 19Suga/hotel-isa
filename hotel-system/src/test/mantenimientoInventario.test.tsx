import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ rpc: vi.fn(), queue: vi.fn(), stock: vi.fn(), history: vi.fn(), move: vi.fn(), assign: vi.fn(), update: vi.fn() }))
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ perfil: { rol: 'Administrador', nombre_completo: 'Admin' } }) }))
vi.mock('../components/PersonalLayout', () => ({ default: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }))
vi.mock('../repositories/rpcRepository', () => ({ executeRpc: api.rpc }))
vi.mock('../services/api', () => ({ getHabitaciones: vi.fn(async () => []) }))
vi.mock('../services/mantenimientoInventarioService', () => ({
  listarColaMantenimiento: api.queue, listarArticulosInventario: api.stock, listarMovimientosInventario: api.history,
  registrarMovimientoInventario: api.move, asignarAveriaMantenimiento: api.assign, actualizarAveriaMantenimiento: api.update,
  crearArticuloInventario: vi.fn(), registrarAveriaMantenimiento: vi.fn(),
}))
import MantenimientoInventario from '../pages/personal/MantenimientoInventario'

beforeEach(() => {
  vi.clearAllMocks()
  api.queue.mockResolvedValue([{ id:'i1',codigo:'INC-1',categoria:'mantenimiento',subcategoria:'Ascensores',titulo:'Ascensor detenido',descripcion:'No responde',prioridad:'alta',estado:'asignada',habitacion_id:null,habitacion_num:null,area_afectada:'Ascensor A',asignado_a_id:'p1',asignado_a:'Técnico',solucion:null,created_at:'2026-11-29' }])
  api.stock.mockResolvedValue([{ id:'a1',codigo:null,nombre:'Filtro',descripcion:null,categoria:'Mantenimiento',unidad_medida:'unidad',stock_actual:4,stock_minimo:1,activo:true }])
  api.history.mockResolvedValue([])
  api.rpc.mockResolvedValue([])
  api.assign.mockResolvedValue(undefined); api.update.mockResolvedValue(undefined); api.move.mockResolvedValue(undefined)
})

it('carga el trabajo de mantenimiento y permite iniciar una tarea', async () => {
  render(<MemoryRouter><MantenimientoInventario /></MemoryRouter>)
  expect(await screen.findByText('INC-1 · Ascensor detenido')).toBeTruthy()
  fireEvent.click(screen.getByRole('button',{name:'Iniciar trabajo'}))
  await waitFor(()=>expect(api.rpc).toHaveBeenCalledWith('rpc_mantenimiento_actualizar', expect.objectContaining({p_estado:'en_proceso'})))
})

it('muestra el stock y persiste entradas por la operación de movimientos', async () => {
  vi.stubGlobal('crypto',{...crypto,randomUUID:()=> 'idempotency-key'})
  render(<MemoryRouter><MantenimientoInventario /></MemoryRouter>)
  fireEvent.click(screen.getByText('Inventario'))
  await screen.findByRole('heading',{name:'Catálogo y existencias'})
  fireEvent.click(await screen.findByRole('button',{name:'Entrada'}))
  fireEvent.change(screen.getByLabelText('Cantidad del movimiento'),{target:{value:'2'}})
  fireEvent.change(screen.getByLabelText('Motivo del movimiento'),{target:{value:'Compra recibida'}})
  fireEvent.click(screen.getByRole('button',{name:'Confirmar movimiento'}))
  await waitFor(()=>expect(api.move).toHaveBeenCalledWith('a1','entrada',2,'Compra recibida','idempotency-key'))
  vi.unstubAllGlobals()
})

it('no envía una salida superior al stock disponible', async () => {
  vi.stubGlobal('crypto',{...crypto,randomUUID:()=> 'idempotency-key'})
  render(<MemoryRouter><MantenimientoInventario /></MemoryRouter>)
  fireEvent.click(screen.getByText('Inventario'))
  fireEvent.click(await screen.findByRole('button',{name:'Salida'}))
  fireEvent.change(screen.getByLabelText('Cantidad del movimiento'),{target:{value:'5'}})
  fireEvent.change(screen.getByLabelText('Motivo del movimiento'),{target:{value:'Prueba stock'} })
  fireEvent.click(screen.getByRole('button',{name:'Confirmar movimiento'}))
  expect(await screen.findByRole('alert')).toHaveTextContent('La salida supera el stock disponible.')
  expect(api.move).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
})

it('muestra el rechazo backend cuando la cola niega acceso', async () => {
  api.queue.mockRejectedValueOnce(new Error('No autorizado'))
  render(<MemoryRouter><MantenimientoInventario /></MemoryRouter>)
  expect(await screen.findByRole('alert')).toHaveTextContent('No autorizado')
})
