export function checklistCompleto(items: readonly { completado: boolean }[]): boolean {
  return items.every((item) => item.completado);
}

export function puedeCompletarLimpieza(params: {
  rol: string | undefined;
  estado: string;
  asignadoA: string | null | undefined;
  personalActualId: string | null;
  checklistCargado: boolean;
  checklist: readonly { completado: boolean }[];
}): boolean {
  return params.rol === 'Housekeeping'
    && params.estado === 'en_progreso'
    && Boolean(params.asignadoA && params.asignadoA === params.personalActualId)
    && params.checklistCargado
    && checklistCompleto(params.checklist);
}

export function puedeInspeccionarTarea(params: {
  rol: string | undefined;
  estado: string;
  asignadoA: string | null | undefined;
  personalActualId: string | null;
}): boolean {
  return params.rol === 'Supervisor'
    && params.estado === 'completada'
    && !(params.asignadoA && params.asignadoA === params.personalActualId);
}

export function puedeRechazarInspeccion(params: {
  rol: string | undefined;
  estado: string;
  observacion: string;
}): boolean {
  return params.rol === 'Supervisor' && params.estado === 'completada' && Boolean(params.observacion.trim());
}

export function puedeReabrirTarea(params: {
  rol: string | undefined;
  estado: string;
  asignadoA: string | null | undefined;
  personalActualId: string | null;
}): boolean {
  return params.rol === 'Housekeeping'
    && params.estado === 'rechazada'
    && Boolean(params.asignadoA && params.asignadoA === params.personalActualId);
}

export type HabitacionCiclo = { id: string; estado: string };
export type TareaCiclo = { id: string; habitacion_id: string; estado: string };

export function habitacionesLimpiezaSinTarea<T extends HabitacionCiclo>(
  habitaciones: readonly T[],
  tareas: readonly TareaCiclo[],
): T[] {
  return habitaciones.filter((habitacion) => habitacion.estado === 'limpieza'
    && !tareas.some((tarea) => tarea.habitacion_id === habitacion.id && tarea.estado !== 'aprobada'));
}

export function puedeCrearTareaHabitacion(habitacion: HabitacionCiclo, tareas: readonly TareaCiclo[]): boolean {
  return habitacion.estado === 'limpieza'
    && !tareas.some((tarea) => tarea.habitacion_id === habitacion.id && tarea.estado !== 'aprobada');
}

export function puedeLiberarPorInspeccion(params: {
  estadoHabitacion: string;
  estadoTarea: string;
}): boolean {
  return params.estadoHabitacion === 'limpieza'
    && params.estadoTarea === 'aprobada';
}
