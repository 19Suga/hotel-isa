import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Checkout from '../pages/personal/Checkout'
import * as api from '../services/api'

vi.mock('../components/PersonalLayout', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

vi.mock('../services/api', () => ({
  getReservasEnEstadia: vi.fn(),
  getMetodosPago: vi.fn(),
  getReservaDetalle: vi.fn(),
  registrarPagoReserva: vi.fn(),
  registrarCheckout: vi.fn(),
}))

const reserva = {
  id: 'reserva-1', codigo_reserva: 'RES-001', estado: 'en_estadia',
  fecha_entrada: '2026-12-01', fecha_salida: '2026-12-02',
  total_estimado: 100, total_pagado: 0, cantidad_adultos: 1, cantidad_ninos: 0,
  cliente_id: 'cliente-1', cliente_nombre: 'Ana Prueba', cliente_correo: 'ana@example.test',
  cliente_telefono: null, tipo_documento: null, numero_documento: null,
  habitacion_id: 'habitacion-1', habitacion_numero: '101', habitacion_piso: 1,
  habitacion_tipo: 'Simple', habitacion_estado: 'ocupada', checkin_id: 'checkin-1',
}

describe('pago durante check-out', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getReservasEnEstadia).mockResolvedValue([reserva])
    vi.mocked(api.getMetodosPago).mockResolvedValue([{ id: 'metodo-1', nombre: 'Efectivo' }])
    vi.mocked(api.registrarPagoReserva).mockResolvedValue(undefined)
  })

  it('evita repetir un pago ya registrado si falla la recarga y permite consultar de nuevo', async () => {
    vi.mocked(api.getReservaDetalle)
      .mockResolvedValueOnce({ pagos: [] } as Awaited<ReturnType<typeof api.getReservaDetalle>>)
      .mockRejectedValueOnce(new Error('red interrumpida'))
      .mockResolvedValueOnce({ pagos: [{ monto: 100, estado: 'aprobado', tipo_pago: 'pago_total' }] } as Awaited<ReturnType<typeof api.getReservaDetalle>>)

    render(<MemoryRouter><Checkout /></MemoryRouter>)
    fireEvent.click((await screen.findAllByText('RES-001'))[0])
    await screen.findByText('+ Agregar pago')
    fireEvent.click(screen.getByText('+ Agregar pago'))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'metodo-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Monto total/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar pago' }))

    await screen.findByText(/El pago se registró, pero no se pudo actualizar/)
    expect(api.registrarPagoReserva).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Registrar pago' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar consulta de pagos' }))
    await waitFor(() => expect(screen.getByRole('button', { name: /Continuar/ }).hasAttribute('disabled')).toBe(false))
    expect(api.registrarPagoReserva).toHaveBeenCalledTimes(1)
  })

  it('exige consultar pagos tras una respuesta incierta del registro', async () => {
    vi.mocked(api.getReservaDetalle)
      .mockResolvedValueOnce({ pagos: [] } as Awaited<ReturnType<typeof api.getReservaDetalle>>)
      .mockResolvedValueOnce({ pagos: [] } as Awaited<ReturnType<typeof api.getReservaDetalle>>)
    vi.mocked(api.registrarPagoReserva).mockRejectedValueOnce(new Error('tiempo agotado'))

    render(<MemoryRouter><Checkout /></MemoryRouter>)
    fireEvent.click((await screen.findAllByText('RES-001'))[0])
    await screen.findByText('+ Agregar pago')
    fireEvent.click(screen.getByText('+ Agregar pago'))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'metodo-1' } })
    fireEvent.click(screen.getByRole('button', { name: /Monto total/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Registrar pago' }))

    await screen.findByText(/No se pudo confirmar el resultado del pago/)
    expect(screen.queryByRole('button', { name: 'Registrar pago' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar consulta de pagos' }))
    await screen.findByText('+ Agregar pago')
    expect(api.registrarPagoReserva).toHaveBeenCalledTimes(1)
  })
})
