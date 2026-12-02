import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  catalogo: vi.fn(), servicios: vi.fn(), traslados: vi.fn(), crearServicio: vi.fn(), crearTraslado: vi.fn(),
}))
vi.mock('../services/solicitudesHotelService', () => ({
  obtenerCatalogoServicios: api.catalogo,
  obtenerMisSolicitudesServicio: api.servicios,
  obtenerMisTrasladosWeb: api.traslados,
  crearSolicitudServicio: api.crearServicio,
  crearSolicitudTraslado: api.crearTraslado,
}))

import ServiciosCliente from '../pages/cliente/ServiciosCliente'

beforeEach(() => {
  vi.clearAllMocks()
  api.catalogo.mockResolvedValue([{ id: 'svc-1', nombre: 'Lavandería', descripcion: 'Descripción del catálogo', tipo: 'hotel', precio: 17, incluido: false, activo: true }])
  api.servicios.mockResolvedValue([])
  api.traslados.mockResolvedValue([])
  api.crearServicio.mockResolvedValue(undefined)
  api.crearTraslado.mockResolvedValue(undefined)
})

it('presenta la información real del catálogo y crea una solicitud sin convertirla en incidencia', async () => {
  render(<MemoryRouter><ServiciosCliente /></MemoryRouter>)
  fireEvent.change(await screen.findByLabelText('Servicio del catálogo'), { target: { value: 'svc-1' } })
  expect(screen.getByText('Descripción del catálogo')).toBeInTheDocument()
  expect(screen.getByText('Precio de catálogo: 17.00')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Detalle de la solicitud (opcional)'), { target: { value: 'Recoger después de las 15:00' } })
  fireEvent.click(screen.getByRole('button', { name: 'Solicitar servicio' }))
  await waitFor(() => expect(api.crearServicio).toHaveBeenCalledWith('svc-1', 'Recoger después de las 15:00'))
  expect(await screen.findByRole('status')).toHaveTextContent('Solicitud registrada')
})

it('valida contacto y campos de traslado antes de enviar', async () => {
  render(<MemoryRouter><ServiciosCliente /></MemoryRouter>)
  await screen.findByLabelText('Servicio del catálogo')
  fireEvent.change(screen.getByLabelText('Origen'), { target: { value: 'Hotel' } })
  fireEvent.submit(screen.getByRole('region', { name: 'Solicitud de traslado' }).querySelector('form')!)
  expect(await screen.findByRole('alert')).toHaveTextContent('Completa origen, destino')
  expect(api.crearTraslado).not.toHaveBeenCalled()
})
