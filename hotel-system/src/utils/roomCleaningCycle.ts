export type HabitacionLimpieza = { id: string; estado: string };
export type TareaLimpiezaHabitacion = { id: string; habitacion_id: string; estado: string; personal_id?: string | null };

export function tareaAbiertaParaHabitacion(tarea: TareaLimpiezaHabitacion): boolean {
  return tarea.estado !== 'aprobada';
}

export function getTareaAbiertaHabitacion<T extends TareaLimpiezaHabitacion>(
  habitacionId: string,
  tareas: readonly T[],
): T | null {
  return tareas.find((tarea) => tarea.habitacion_id === habitacionId && tareaAbiertaParaHabitacion(tarea)) ?? null;
}

export function getHabitacionesLimpiezaSinTarea<T extends HabitacionLimpieza>(
  habitaciones: readonly T[],
  tareas: readonly TareaLimpiezaHabitacion[],
): T[] {
  return habitaciones.filter((habitacion) =>
    habitacion.estado === 'limpieza' && getTareaAbiertaHabitacion(habitacion.id, tareas) === null,
  );
}

export function puedeCrearTareaLimpiezaUnica(
  habitacion: HabitacionLimpieza,
  tareas: readonly TareaLimpiezaHabitacion[],
): boolean {
  return habitacion.estado === 'limpieza' && getTareaAbiertaHabitacion(habitacion.id, tareas) === null;
}

export function puedeLiberarHabitacionPorInspeccion(params: {
  estadoHabitacion: string;
  estadoTarea: string;
}): boolean {
  return params.estadoHabitacion === 'limpieza'
    && params.estadoTarea === 'aprobada';
}

export function puedeAsignarTareaLimpieza(params: {
  rolActor: string;
  cargoDestino: string | null | undefined;
  personalActivo: boolean;
}): boolean {
  return ['Administrador','Supervisor'].includes(params.rolActor)
    && params.cargoDestino === 'Housekeeping'
    && params.personalActivo;
}
