import { describe, expect, it } from 'vitest'
import { validarSolicitudTraslado } from '../../../HotelApp/src/utils/trasladosWorkflow'

const completa = { origen: 'Hotel', destino: 'Aeropuerto', fecha: '2026-12-02', hora: '09:30', pasajeros: '2', contactoNombre: 'Ana', contactoTelefono: '+591 70000000' }
describe('validación local de solicitudes de traslado', () => {
  it('acepta los datos requeridos de traslado de huésped', () => expect(validarSolicitudTraslado(completa)).toBeNull())
  it('requiere origen y destino', () => expect(validarSolicitudTraslado({ ...completa, destino: ' ' })).toContain('origen y destino'))
  it('requiere fecha y hora válidas', () => expect(validarSolicitudTraslado({ ...completa, hora: 'xx' })).toContain('fecha y hora'))
  it('rechaza pasajeros fraccionarios o menores que uno', () => {
    expect(validarSolicitudTraslado({ ...completa, pasajeros: '0' })).toContain('pasajeros')
    expect(validarSolicitudTraslado({ ...completa, pasajeros: '1.5' })).toContain('pasajeros')
  })
  it('requiere contacto de huésped', () => expect(validarSolicitudTraslado({ ...completa, contactoTelefono: '' })).toContain('contacto'))
})
