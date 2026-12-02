export function createSingleFlight() {
  let enCurso = false;
  return {
    async ejecutar<T>(operacion: () => Promise<T>): Promise<{ iniciado: true; resultado: T } | { iniciado: false }> {
      if (enCurso) return { iniciado: false };
      enCurso = true;
      try {
        return { iniciado: true, resultado: await operacion() };
      } finally {
        enCurso = false;
      }
    },
  };
}
