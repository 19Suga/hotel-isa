import { describe, expect, it } from 'vitest';
import { checklistCompleto, puedeCompletarLimpieza, puedeInspeccionarTarea, puedeReabrirTarea } from '../../../HotelApp/src/utils/housekeepingWorkflow';

describe('flujo operativo móvil de housekeeping', () => {
  it('permite completar un checklist vacío tal como lo hace la web', () => {
    expect(checklistCompleto([])).toBe(true);
  });

  it('no permite finalizar si queda un elemento pendiente', () => {
    expect(checklistCompleto([{ completado: true }, { completado: false }])).toBe(false);
  });

  it('permite finalizar cuando todos los elementos están completados', () => {
    expect(checklistCompleto([{ completado: true }, { completado: true }])).toBe(true);
  });

  it('solo habilita la inspección a Supervisor en tareas completadas', () => {
    expect(puedeInspeccionarTarea({ rol: 'Supervisor', estado: 'completada', asignadoA: 'hk-1', personalActualId: 'sup-1' })).toBe(true);
    expect(puedeInspeccionarTarea({ rol: 'Housekeeping', estado: 'completada', asignadoA: 'hk-1', personalActualId: 'hk-2' })).toBe(false);
    expect(puedeInspeccionarTarea({ rol: 'Supervisor', estado: 'en_progreso', asignadoA: 'hk-1', personalActualId: 'sup-1' })).toBe(false);
  });

  it('bloquea autoinspección de la persona asignada', () => {
    expect(puedeInspeccionarTarea({ rol: 'Supervisor', estado: 'completada', asignadoA: 'sup-1', personalActualId: 'sup-1' })).toBe(false);
  });

  it('solo permite reabrir una tarea rechazada a la persona Housekeeping asignada', () => {
    expect(puedeReabrirTarea({ rol: 'Housekeeping', estado: 'rechazada', asignadoA: 'hk-1', personalActualId: 'hk-1' })).toBe(true);
    expect(puedeReabrirTarea({ rol: 'Housekeeping', estado: 'rechazada', asignadoA: 'hk-1', personalActualId: 'hk-2' })).toBe(false);
    expect(puedeReabrirTarea({ rol: 'Supervisor', estado: 'rechazada', asignadoA: 'hk-1', personalActualId: 'sup-1' })).toBe(false);
    expect(puedeReabrirTarea({ rol: 'Housekeeping', estado: 'completada', asignadoA: 'hk-1', personalActualId: 'hk-1' })).toBe(false);
  });
  it('blocks completion after checklist load failure', () => {
    expect(puedeCompletarLimpieza({ rol: 'Housekeeping', estado: 'en_progreso', asignadoA: 'hk-1', personalActualId: 'hk-1', checklistCargado: false, checklist: [] })).toBe(false);
  });

  it('allows completion only for assigned staff with valid state and checklist', () => {
    const base = { rol: 'Housekeeping', estado: 'en_progreso', asignadoA: 'hk-1', personalActualId: 'hk-1', checklistCargado: true };
    expect(puedeCompletarLimpieza({ ...base, checklist: [] })).toBe(true);
    expect(puedeCompletarLimpieza({ ...base, personalActualId: 'hk-2', checklist: [] })).toBe(false);
    expect(puedeCompletarLimpieza({ ...base, estado: 'pendiente', checklist: [] })).toBe(false);
    expect(puedeCompletarLimpieza({ ...base, checklist: [{ completado: false }] })).toBe(false);
  });
});
