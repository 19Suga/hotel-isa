import { Component, type ReactNode } from 'react'

export default class ErrorAplicacion extends Component<{ children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false }

  static getDerivedStateFromError() {
    return { fallo: true }
  }

  render() {
    if (!this.state.fallo) return this.props.children

    return (
      <main className="min-h-screen grid place-content-center gap-4 p-6 text-center" role="alert">
        <h1 className="text-2xl">No se pudo cargar esta página</h1>
        <button className="rounded border px-4 py-2" onClick={() => window.location.reload()}>
          Volver a cargar
        </button>
      </main>
    )
  }
}
