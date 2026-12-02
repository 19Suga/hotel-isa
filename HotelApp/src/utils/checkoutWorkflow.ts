export type ValidacionCheckoutMovil = {
  historialPagos: unknown;
  totalReserva: number;
  cargos: number;
  descuento: number;
  netoPagado: number;
};

export function validarCheckoutMovil(params: ValidacionCheckoutMovil):
  | { valido: true; saldo: number }
  | { valido: false; motivo: 'historial' | 'importes' | 'saldo'; saldo: number } {
  if (!Array.isArray(params.historialPagos)) return { valido: false, motivo: 'historial', saldo: 0 };
  const { totalReserva, cargos, descuento, netoPagado } = params;
  if (![totalReserva, cargos, descuento, netoPagado].every(Number.isFinite)
    || totalReserva <= 0 || cargos < 0 || descuento < 0 || netoPagado < 0
    || descuento > totalReserva + cargos) {
    return { valido: false, motivo: 'importes', saldo: 0 };
  }
  const saldo = Math.max(0, Math.round((totalReserva + cargos - descuento - netoPagado + Number.EPSILON) * 100) / 100);
  if (saldo > 0) return { valido: false, motivo: 'saldo', saldo };
  return { valido: true, saldo };
}
