import { describe, expect, it } from 'vitest';
import {
  getHabitacionesLimpiezaSinTarea,
  getTareaAbiertaHabitacion,
  puedeAsignarTareaLimpieza,
  puedeCrearTareaLimpiezaUnica,
  puedeLiberarHabitacionPorInspeccion,
} from '../utils/roomCleaningCycle';
import {
  puedeCompletarLimpieza,
  puedeInspeccionarTarea,
  puedeReabrirTarea,
  puedeRechazarInspeccion,
} from '../../../HotelApp/src/utils/housekeepingWorkflow';

const habitacion = { id: 'room-1', numero: '101', estado: 'limpieza' };
const tarea = (estado: string, personal_id: string | null = 'hk-1') => ({
  id: `task-${estado}`, habitacion_id: 'room-1', estado, personal_id,
});

describe('ciclo post checkout web y móvil', () => {
  it('detecta habitación limpieza sin tarea y no incluye las que ya tienen tarea', () => {
    expect(getHabitacionesLimpiezaSinTarea([habitacion], [])).toEqual([habitacion]);
    expect(getHabitacionesLimpiezaSinTarea([habitacion], [tarea('pendiente')])).toEqual([]);
  });

  it.each(['pendiente', 'en_progreso', 'completada', 'rechazada'])(
    'trata %s como ciclo activo y bloquea duplicados', (estado) => {
      expect(puedeCrearTareaLimpiezaUnica(habitacion, [tarea(estado)])).toBe(false);
      expect(getTareaAbiertaHabitacion('room-1', [tarea(estado)])?.estado).toBe(estado);
    },
  );

  it('permite nueva tarea solo cuando el ciclo previo fue aprobado', () => {
    expect(puedeCrearTareaLimpiezaUnica(habitacion, [tarea('aprobada')])).toBe(true);
    expect(getHabitacionesLimpiezaSinTarea([habitacion], [tarea('aprobada')])).toEqual([habitacion]);
  });

  it('valida asignación y reasignación a personal Housekeeping activo por Admin/Supervisor', () => {
    expect(puedeAsignarTareaLimpieza({ rolActor: 'Supervisor', cargoDestino: 'Housekeeping', personalActivo: true })).toBe(true);
    expect(puedeAsignarTareaLimpieza({ rolActor: 'Administrador', cargoDestino: 'Housekeeping', personalActivo: true })).toBe(true);
    expect(puedeAsignarTareaLimpieza({ rolActor: 'Housekeeping', cargoDestino: 'Housekeeping', personalActivo: true })).toBe(false);
    expect(puedeAsignarTareaLimpieza({ rolActor: 'Supervisor', cargoDestino: 'Recepcionista', personalActivo: true })).toBe(false);
    expect(puedeAsignarTareaLimpieza({ rolActor: 'Supervisor', cargoDestino: 'Housekeeping', personalActivo: false })).toBe(false);
  });

  it('bloquea finalización con checklist incompleto y permite finalizar el asignado cuando está completo', () => {
    const base = { rol: 'Housekeeping', estado: 'en_progreso', asignadoA: 'hk-1', personalActualId: 'hk-1', checklistCargado: true };
    expect(puedeCompletarLimpieza({ ...base, checklist: [{ completado: true }, { completado: false }] })).toBe(false);
    expect(puedeCompletarLimpieza({ ...base, checklist: [{ completado: true }, { completado: true }] })).toBe(true);
  });

  it('una limpieza completada no libera habitación antes de aprobación', () => {
    expect(puedeLiberarHabitacionPorInspeccion({ estadoHabitacion: 'limpieza', estadoTarea: 'completada' })).toBe(false);
    expect(puedeLiberarHabitacionPorInspeccion({ estadoHabitacion: 'limpieza', estadoTarea: 'pendiente' })).toBe(false);
  });

  it('Supervisor puede inspeccionar una tarea completada y no puede aprobar su propio trabajo', () => {
    expect(puedeInspeccionarTarea({ rol: 'Supervisor', estado: 'completada', asignadoA: 'hk-1', personalActualId: 'sup-1' })).toBe(true);
    expect(puedeInspeccionarTarea({ rol: 'Supervisor', estado: 'completada', asignadoA: 'sup-1', personalActualId: 'sup-1' })).toBe(false);
    expect(puedeLiberarHabitacionPorInspeccion({ estadoHabitacion: 'limpieza', estadoTarea: 'aprobada' })).toBe(true);
  });

  it('rechazo requiere motivo; permite corrección por el asignado y reinspección', () => {
    expect(puedeRechazarInspeccion({ rol: 'Supervisor', estado: 'completada', observacion: '   ' })).toBe(false);
    expect(puedeRechazarInspeccion({ rol: 'Supervisor', estado: 'completada', observacion: 'Falta limpiar baño' })).toBe(true);
    expect(puedeLiberarHabitacionPorInspeccion({ estadoHabitacion: 'limpieza', estadoTarea: 'rechazada' })).toBe(false);
    expect(puedeReabrirTarea({ rol: 'Housekeeping', estado: 'rechazada', asignadoA: 'hk-1', personalActualId: 'hk-1' })).toBe(true);
    expect(puedeInspeccionarTarea({ rol: 'Supervisor', estado: 'completada', asignadoA: 'hk-1', personalActualId: 'sup-1' })).toBe(true);
  });
});
