import { describe, expect, it } from 'vitest';
import { validarCheckout } from '../utils/checkoutValidation';
import { validarCheckoutMovil } from '../../../HotelApp/src/utils/checkoutWorkflow';
import { createSingleFlight as createSingleFlightWeb } from '../utils/singleFlight';
import { createSingleFlight as createSingleFlightMovil } from '../../../HotelApp/src/utils/singleFlight';

describe('validacion local del check-out', () => {
  it('bloquea mientras carga el historial aunque exista un valor anterior', () => {
    expect(validarCheckout({ historialCargado: true, cargandoHistorial: true, totalBase: 100, cargos: 0, descuento: 0, saldoPendiente: 0 })).toEqual({ valido: false, motivo: 'historial' });
  });

  it('bloquea si el historial no se cargo', () => {
    expect(validarCheckout({ historialCargado: false, cargandoHistorial: false, totalBase: 100, cargos: 0, descuento: 0, saldoPendiente: 0 })).toEqual({ valido: false, motivo: 'historial' });
  });

  it('bloquea un saldo positivo o no numerico', () => {
    expect(validarCheckout({ historialCargado: true, cargandoHistorial: false, totalBase: 100, cargos: 0, descuento: 0, saldoPendiente: 1 })).toEqual({ valido: false, motivo: 'saldo' });
    expect(validarCheckout({ historialCargado: true, cargandoHistorial: false, totalBase: 100, cargos: 0, descuento: 0, saldoPendiente: Number.NaN })).toEqual({ valido: false, motivo: 'importes' });
  });

  it('permite continuar solo con historial cargado y saldo cero', () => {
    expect(validarCheckout({ historialCargado: true, cargandoHistorial: false, totalBase: 100, cargos: 0, descuento: 0, saldoPendiente: 0 })).toEqual({ valido: true });
  });

  it('móvil rechaza historial ausente, saldo y descuentos fuera de rango', () => {
    expect(validarCheckoutMovil({ historialPagos: null, totalReserva: 100, cargos: 0, descuento: 0, netoPagado: 100 }).motivo).toBe('historial');
    expect(validarCheckoutMovil({ historialPagos: [], totalReserva: 100, cargos: 0, descuento: 0, netoPagado: 99 }).motivo).toBe('saldo');
    expect(validarCheckoutMovil({ historialPagos: [], totalReserva: 100, cargos: 0, descuento: 101, netoPagado: 0 }).motivo).toBe('importes');
  });

  it('web y móvil no duplican una operación concurrente y liberan el bloqueo tras error', async () => {
    for (const crearBloqueo of [createSingleFlightWeb, createSingleFlightMovil]) {
      const bloqueo = crearBloqueo();
      let terminar!: () => void;
      const pendiente = bloqueo.ejecutar(() => new Promise<void>((resolve) => { terminar = resolve; }));
      const duplicada = await bloqueo.ejecutar(async () => undefined);
      expect(duplicada.iniciado).toBe(false);
      terminar();
      expect((await pendiente).iniciado).toBe(true);
      await expect(bloqueo.ejecutar(async () => { throw new Error('fallo'); })).rejects.toThrow('fallo');
      expect((await bloqueo.ejecutar(async () => 'reintento')).iniciado).toBe(true);
    }
  });
});
