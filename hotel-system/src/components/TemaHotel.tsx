import { useLayoutEffect, useState } from 'react'

type Tema = 'claro' | 'oscuro'

const temaGuardado = (): Tema => {
  try {
    return window.localStorage.getItem('tema-hotel') === 'oscuro' ? 'oscuro' : 'claro'
  } catch {
    return 'claro'
  }
}

export default function TemaHotel() {
  const [tema, setTema] = useState<Tema>(temaGuardado)

  useLayoutEffect(() => {
    document.documentElement.dataset.temaHotel = tema
    document.documentElement.style.colorScheme = tema === 'oscuro' ? 'dark' : 'light'
    try {
      window.localStorage.setItem('tema-hotel', tema)
    } catch {
      // El selector sigue funcionando si el navegador impide guardar preferencias.
    }
  }, [tema])

  return (
    <button type="button" className="hotel-tema" aria-label={`Activar modo ${tema === 'claro' ? 'oscuro' : 'claro'}`}
      onClick={() => setTema(actual => actual === 'claro' ? 'oscuro' : 'claro')}>
      <span className="hotel-tema-marca" aria-hidden="true">{tema === 'claro' ? '◐' : '◑'}</span>
      <span>{tema === 'claro' ? 'Modo oscuro' : 'Modo claro'}</span>
    </button>
  )
}
