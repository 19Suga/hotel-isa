export type SolicitudHotel = { origen: string; titulo: string };

/** Contrato creado por solicitarServicio() en la app móvil. */
export function esSolicitudServicioHotel(solicitud: SolicitudHotel): boolean {
  return solicitud.origen === 'cliente'
    && solicitud.titulo.startsWith('Solicitud de servicio: ');
}
