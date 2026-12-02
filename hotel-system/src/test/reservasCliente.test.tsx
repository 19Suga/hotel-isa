import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import InicioCliente from '../pages/cliente/InicioCliente'
import FacturaCliente from '../pages/cliente/FacturaCliente'
import CalendarioCliente from '../pages/cliente/CalendarioCliente'
import LoyaltyBadge from '../components/LoyaltyBadge'
import { fechaActualHotel } from '../utils/vigenciaReserva'

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ perfil: { usuario_id: 'cliente-1', cliente_id: 'ficha-1', nombre_completo: 'Cliente de prueba' } }),
}))

const api = vi.hoisted(() => ({ reservas: vi.fn(), notificaciones: vi.fn(async () => [] as unknown[]), marcarLeida: vi.fn(async () => {}), factura: vi.fn() }))
vi.mock('../services/api', () => ({
  getMisReservas: api.reservas,
  getMisNotificaciones: api.notificaciones,
  marcarNotificacionLeida: api.marcarLeida,
  getResenasPublicas: async () => [],
  getMisFavoritos: async () => [],
  getPortadasHabitaciones: async () => [],
}))

vi.mock('../services/supabase', () => ({
  supabase: {
    rpc: api.factura,
    from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [] }) }) }) }) }),
  },
}))

it('archiva las reservas no presentadas y ofrece la acción correcta en las vigentes', async () => {
  const diasDesdeHoy = (dias: number) => {
    const fecha = new Date(`${fechaActualHotel()}T00:00:00Z`)
    fecha.setUTCDate(fecha.getUTCDate() + dias)
    return fecha.toISOString().slice(0, 10)
  }

  api.reservas.mockResolvedValue([
    { reserva_id: 'r1', codigo_reserva: 'RES-VENCIDA', fecha_entrada: diasDesdeHoy(-1), fecha_salida: diasDesdeHoy(1), estado: 'confirmada' },
    { reserva_id: 'r2', codigo_reserva: 'RES-PROXIMA', fecha_entrada: diasDesdeHoy(7), fecha_salida: diasDesdeHoy(8), estado: 'confirmada' },
    { reserva_id: 'r3', codigo_reserva: 'RES-FUTURA', fecha_entrada: diasDesdeHoy(8), fecha_salida: diasDesdeHoy(9), estado: 'pendiente' },
  ])
  render(<MemoryRouter><InicioCliente /></MemoryRouter>)
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Mis reservas', exact: true }))

  const vencida = within(await screen.findByRole('article', { name: 'RES-VENCIDA' }))
  expect(vencida.getByText('No se presentó')).toBeInTheDocument()
  expect(vencida.queryByRole('button')).not.toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Historial' })).getByRole('article', { name: 'RES-VENCIDA' })).toBeInTheDocument()

  const proxima = within(screen.getByRole('article', { name: 'RES-PROXIMA' }))
  expect(proxima.getByRole('button', { name: 'Solicitar cancelación' })).toBeInTheDocument()
  expect(proxima.getByRole('button', { name: 'Pre check-in' })).toBeInTheDocument()
  expect(within(screen.getByRole('article', { name: 'RES-FUTURA' })).getByRole('button', { name: 'Cancelar reserva' })).toBeInTheDocument()
})

it('agrupa los avisos y mantiene la acción de lectura', async () => {
  api.reservas.mockResolvedValue([])
  api.notificaciones.mockResolvedValueOnce([
    { id: 'n1', titulo: '✅ Reserva confirmada', mensaje: 'Tu reserva está confirmada.', tipo: 'reserva', leida: false, created_at: '2026-11-25T16:00:00Z' },
    { id: 'n2', titulo: 'Pago registrado', mensaje: 'Se confirmó tu pago.', tipo: 'pago', leida: true, created_at: '2026-11-25T15:00:00Z' },
    { id: 'n3', titulo: 'Información del hotel', mensaje: 'Horario de recepción.', tipo: 'otro', leida: true, created_at: '2026-11-25T15:00:00Z' },
  ])
  render(<MemoryRouter><InicioCliente /></MemoryRouter>)
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Notificaciones', exact: true }))

  const reservas = within(await screen.findByRole('region', { name: 'Reservas' }))
  expect(reservas.getByText('Reserva confirmada', { exact: true })).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Pagos' })).getByText('Pago registrado')).toBeInTheDocument()
  expect(within(screen.getByRole('region', { name: 'Avisos generales' })).getByText('Información del hotel')).toBeInTheDocument()
  fireEvent.click(reservas.getByRole('button', { name: /Marcar como leída/ }))
  expect(api.marcarLeida).toHaveBeenCalledWith('n1')
  expect(await reservas.findByText('1 aviso')).toBeInTheDocument()
})

it('combina texto, tipo y fechas inclusivas según la hora de Bolivia', async () => {
  api.reservas.mockResolvedValue([])
  api.notificaciones.mockResolvedValueOnce([
    { id: 'a', titulo: 'Recepción confirmó tu pago', mensaje: 'Reserva RES-123', tipo: 'pago', leida: true, created_at: '2026-11-26T03:59:59Z' },
    { id: 'b', titulo: 'Recepción confirmó tu reserva', mensaje: 'Reserva RES-123', tipo: 'reserva', leida: true, created_at: '2026-11-25T16:00:00Z' },
    { id: 'c', titulo: 'Recepción registró otro pago', mensaje: 'Reserva RES-123', tipo: 'pago', leida: true, created_at: '2026-11-26T04:00:00Z' },
  ])
  render(<MemoryRouter><InicioCliente /></MemoryRouter>)
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: 'Notificaciones', exact: true }))
  const buscar = await screen.findByRole('searchbox')
  fireEvent.change(buscar, { target: { value: 'recepcion res-123' } })
  fireEvent.change(screen.getByLabelText('Tipo de aviso'), { target: { value: 'pago' } })
  fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-25' } })
  fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-11-25' } })
  expect(screen.getByText('1 resultado')).toBeInTheDocument()
  expect(screen.getByText('Recepción confirmó tu pago')).toBeInTheDocument()
  expect(screen.queryByText('Recepción registró otro pago')).not.toBeInTheDocument()

  fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-26' } })
  expect(screen.getByText('La fecha final debe ser igual o posterior a la inicial.')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
  expect(screen.getByText('3 resultados')).toBeInTheDocument()
  fireEvent.change(buscar, { target: { value: 'sin coincidencias' } })
  expect(screen.getByText('No encontramos avisos con esos filtros.')).toBeInTheDocument()
})

it('permite completar el título, cambiar la nota y cancelar la reseña con teclado', async () => {
  api.reservas.mockResolvedValue([
    { reserva_id: 'r4', codigo_reserva: 'RES-RESEÑA', fecha_entrada: '2026-11-20', fecha_salida: '2026-11-21', estado: 'finalizada' },
  ])
  render(<MemoryRouter initialEntries={['/cliente/inicio?seccion=reservas']}><InicioCliente /></MemoryRouter>)
  const reserva = within(await screen.findByRole('article', { name: 'RES-RESEÑA' }))
  const abrir = reserva.getByRole('button', { name: 'Calificar estadía' })
  abrir.focus()
  fireEvent.click(abrir)
  const dialogo = screen.getByRole('dialog', { name: 'Calificar estadía' })
  const contenido = within(dialogo)
  const titulo = contenido.getByRole('textbox', { name: 'Título (opcional)' })
  fireEvent.change(titulo, { target: { value: 'Excelente atención' } })
  expect(titulo).toHaveValue('Excelente atención')
  const nota = contenido.getByRole('button', { name: 'Calificación general: 4 de 5' })
  fireEvent.click(nota)
  expect(nota).toHaveAttribute('aria-pressed', 'true')
  expect(contenido.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument()
  fireEvent.keyDown(titulo, { key: 'Escape' })
  expect(dialogo).not.toBeInTheDocument()
  expect(abrir).toHaveFocus()
})

it('respeta el mínimo del calendario y devuelve la fecha en formato ISO', () => {
  const cambiar = vi.fn()
  const { container } = render(<CalendarioCliente etiqueta="Fecha de entrada" valor="" min="2026-11-25" cambiar={cambiar} />)
  const panel = container.querySelector('details')!
  panel.open = true
  expect(screen.getByRole('button', { name: 'Mes anterior' })).toBeDisabled()
  expect(screen.getByRole('button', { name: '24 de noviembre de 2026' })).toBeDisabled()
  fireEvent.click(screen.getByRole('button', { name: '25 de noviembre de 2026' }))
  expect(cambiar).toHaveBeenCalledWith('2026-11-25')
  expect(panel.open).toBe(false)
})

it('conserva el nivel, los puntos y el descuento de Grand Rewards', () => {
  render(<LoyaltyBadge nivel="Plata" puntos={2294} reservas={4} />)
  expect(screen.getByRole('heading', { name: 'Plata' })).toBeInTheDocument()
  expect(screen.getByText(/puntos/)).toBeInTheDocument()
  expect(screen.getByText('5% descuento en reservas')).toBeInTheDocument()
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '33')
})

it('abre la impresión del comprobante con el detalle cargado', async () => {
  api.factura.mockResolvedValueOnce({ error: null, data: {
    codigo_reserva: 'RES-IMPRESION', estado: 'confirmada', fecha_entrada: '2026-11-20', fecha_salida: '2026-11-21',
    created_at: '2026-11-01T16:00:00Z', cantidad_adultos: 1, cantidad_ninos: 0, total_estimado: 420,
    detalle_reserva: [{ noches: 1, precio_noche: 420, subtotal: 420, habitaciones: { numero: '204', piso: 2, tipos_habitacion: { nombre: 'Matrimonial' } } }],
    pagos: [{ id: 'p1', monto: 100, estado: 'aprobado', tipo_pago: 'anticipo', fecha_pago: '2026-11-01T16:00:00Z', metodos_pago: { nombre: 'QR' } }],
  } })
  const imprimir = vi.spyOn(window, 'print').mockImplementation(() => {})
  try {
    render(<MemoryRouter initialEntries={['/cliente/factura/r1']}><Routes><Route path="/cliente/factura/:reservaId" element={<FacturaCliente />} /></Routes></MemoryRouter>)
    expect(await screen.findByText('RES-IMPRESION')).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: /Matrimonial/ })).toBeInTheDocument()
    expect(screen.getByText('Saldo pendiente')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Imprimir o guardar PDF' }))
    expect(imprimir).toHaveBeenCalledOnce()
  } finally {
    imprimir.mockRestore()
  }
})
