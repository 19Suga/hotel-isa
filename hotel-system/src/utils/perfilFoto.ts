export interface ResultadoLecturaPerfil<T> {
  exitoso: boolean
  perfil: T | null
}

export interface ResultadoFotoPerfil<T> extends ResultadoLecturaPerfil<T> {
  fotoUrl: string
}

/** Guarda la foto una sola vez y comunica por separado el resultado de refrescar el perfil. */
export async function guardarFotoYRecargarPerfil<T>(
  guardarFoto: () => Promise<string>,
  recargarPerfil: () => Promise<ResultadoLecturaPerfil<T>>,
): Promise<ResultadoFotoPerfil<T>> {
  const fotoUrl = await guardarFoto()

  try {
    const resultadoLectura = await recargarPerfil()
    return { ...resultadoLectura, fotoUrl }
  } catch {
    return { exitoso: false, perfil: null, fotoUrl }
  }
}
