export type IncidenciasLoadState<T> =
  | { status: 'success'; data: T[] }
  | { status: 'error'; data: T[]; error: unknown };

export async function loadIncidencias<T>(
  load: () => Promise<T[]>,
  previous: T[] = [],
): Promise<IncidenciasLoadState<T>> {
  try {
    return { status: 'success', data: await load() };
  } catch (error) {
    return { status: 'error', data: previous, error };
  }
}

export function createSubmissionLock() {
  let pending = false;
  return {
    get pending() { return pending; },
    async run<T>(operation: () => Promise<T>): Promise<{ accepted: false } | { accepted: true; value: T }> {
      if (pending) return { accepted: false };
      pending = true;
      try {
        return { accepted: true, value: await operation() };
      } finally {
        pending = false;
      }
    },
  };
}
