export type SolicitudTrasladoInput = {
  origen: string; destino: string; fecha: string; hora: string; pasajeros: string;
  contactoNombre: string; contactoTelefono: string;
};

export function validarSolicitudTraslado(input: SolicitudTrasladoInput): string | null {
  if (!input.origen.trim() || !input.destino.trim()) return 'Indica origen y destino.';
  if (!input.fecha || !input.hora || Number.isNaN(new Date(`${input.fecha}T${input.hora}:00`).valueOf())) return 'Indica una fecha y hora válidas.';
  if (!Number.isInteger(Number(input.pasajeros)) || Number(input.pasajeros) < 1) return 'La cantidad de pasajeros debe ser mayor que cero.';
  if (!input.contactoNombre.trim() || !input.contactoTelefono.trim()) return 'Indica nombre y teléfono de contacto.';
  return null;
}
