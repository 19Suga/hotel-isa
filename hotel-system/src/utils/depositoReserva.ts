const CENTAVOS_POR_UNIDAD = 100;

export function redondearImporte(monto: number): number {
  if (!Number.isFinite(monto) || monto < 0) return 0;
  return Math.round((monto + Number.EPSILON) * CENTAVOS_POR_UNIDAD) / CENTAVOS_POR_UNIDAD;
}

export function esImporteMonetarioValido(monto: number): boolean {
  if (!Number.isFinite(monto) || monto <= 0) return false;
  const centavos = monto * CENTAVOS_POR_UNIDAD;
  return Math.abs(centavos - Math.round(centavos)) < 1e-8;
}

export function calcularAnticipoReserva(total: number): number {
  const totalEnCentavos = Math.round((total + Number.EPSILON) * CENTAVOS_POR_UNIDAD);
  if (!Number.isFinite(totalEnCentavos) || totalEnCentavos <= 0) return 0;

  // Redondeo hacia arriba al centavo para no quedar por debajo del 50 %.
  return Math.ceil(totalEnCentavos / 2) / CENTAVOS_POR_UNIDAD;
}

export function cumpleAnticipoReserva(total: number, pagado: number): boolean {
  return redondearImporte(pagado) >= calcularAnticipoReserva(total);
}
