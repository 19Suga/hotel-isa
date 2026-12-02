import { describe, expect, it, vi } from 'vitest';
import { createSubmissionLock, loadIncidencias } from '../../../HotelApp/src/utils/incidenciasWorkflow';

describe('lógica de incidencias usada por móvil', () => {
  it('representa una lista vacía como carga correcta', async () => {
    await expect(loadIncidencias(async () => [])).resolves.toEqual({ status: 'success', data: [] });
  });

  it('conserva la lista cargada cuando falla una actualización', async () => {
    const previous = [{ id: 'i-1' }];
    const result = await loadIncidencias(async () => { throw new Error('offline'); }, previous);
    expect(result).toMatchObject({ status: 'error', data: previous });
  });

  it('permite reintentar y reemplaza la lista al recuperar conexión', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([{ id: 'i-2' }]);
    expect((await loadIncidencias(loader, [{ id: 'i-1' }])).status).toBe('error');
    expect(await loadIncidencias(loader, [{ id: 'i-1' }])).toEqual({ status: 'success', data: [{ id: 'i-2' }] });
  });

  it('recarga la lista actualizada después de enviar una solicitud', async () => {
    const submit = vi.fn().mockResolvedValue(undefined);
    const fetch = vi.fn().mockResolvedValue([{ id: 'i-1', estado: 'asignada' }]);
    const result = await createSubmissionLock().run(async () => {
      await submit();
      return loadIncidencias(fetch);
    });
    expect(submit).toHaveBeenCalledOnce();
    expect(result).toMatchObject({ accepted: true, value: { status: 'success', data: [{ id: 'i-1', estado: 'asignada' }] } });
  });

  it('rechaza envíos dobles y libera el bloqueo al terminar o fallar', async () => {
    const lock = createSubmissionLock();
    let release!: () => void;
    const first = lock.run(() => new Promise<void>((resolve) => { release = resolve; }));
    expect(lock.pending).toBe(true);
    expect(await lock.run(async () => 'duplicado')).toEqual({ accepted: false });
    release();
    expect(await first).toEqual({ accepted: true, value: undefined });
    expect(lock.pending).toBe(false);
    await expect(lock.run(async () => { throw new Error('falló'); })).rejects.toThrow('falló');
    expect(lock.pending).toBe(false);
    expect(await lock.run(async () => 'retry')).toEqual({ accepted: true, value: 'retry' });
  });
});
