export type ValidacionCheckout = {
  historialCargado: boolean;
  cargandoHistorial: boolean;
  totalBase: number;
  cargos: number;
  descuento: number;
  saldoPendiente: number;
};

export function validarCheckout(params: ValidacionCheckout): { valido: true } | { valido: false; motivo: 'historial' | 'importes' | 'saldo' } {
  if (!params.historialCargado || params.cargandoHistorial) return { valido: false, motivo: 'historial' };
  if (![params.totalBase, params.cargos, params.descuento, params.saldoPendiente].every(Number.isFinite)
    || params.totalBase <= 0 || params.cargos < 0 || params.descuento < 0
    || params.descuento > params.totalBase + params.cargos) return { valido: false, motivo: 'importes' };
  if (!Number.isFinite(params.saldoPendiente) || params.saldoPendiente > 0) return { valido: false, motivo: 'saldo' };
  return { valido: true };
}
