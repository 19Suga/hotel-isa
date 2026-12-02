import { describe, expect, it } from 'vitest';
import { esSolicitudServicioHotel } from '../utils/serviciosHotel';

describe('clasificación de solicitudes de servicio del huésped', () => {
  it('reconoce solicitudes emitidas por la operación móvil existente', () => {
    expect(esSolicitudServicioHotel({ origen: 'cliente', titulo: 'Solicitud de servicio: Traslado al aeropuerto' })).toBe(true);
  });

  it('no confunde incidencias normales del cliente ni solicitudes de personal', () => {
    expect(esSolicitudServicioHotel({ origen: 'cliente', titulo: 'Fuga en el baño' })).toBe(false);
    expect(esSolicitudServicioHotel({ origen: 'recepcion', titulo: 'Solicitud de servicio: Traslado' })).toBe(false);
  });
});
