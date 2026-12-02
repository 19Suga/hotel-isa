import { useState } from 'react'
import { fechaActualHotel } from '../../utils/vigenciaReserva'

export type NotificacionCliente = {
  id: string
  titulo: string
  mensaje: string
  tipo: string
  leida: boolean
  created_at: string
  referencia_tipo?: string | null
}

const categorias = [
  { id: 'reserva', titulo: 'Reservas', tipos: ['reserva'] },
  { id: 'pago', titulo: 'Pagos', tipos: ['pago'] },
  { id: 'estancia', titulo: 'Estancia', tipos: ['checkin', 'checkout'] },
  { id: 'servicio', titulo: 'Servicios, traslados e incidencias', tipos: ['housekeeping', 'incidencia', 'servicio', 'traslado'] },
  { id: 'general', titulo: 'Avisos generales', tipos: ['sistema'] },
] as const

const categoriaPorTipo = new Map<string, (typeof categorias)[number]['id']>(
  categorias.flatMap(({ id, tipos }) => tipos.map(tipo => [tipo, id] as const)),
)
const fechaLocal = new Intl.DateTimeFormat('es-BO', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/La_Paz',
})
const limpiarTexto = (texto: string) => texto.replace(/\p{Extended_Pictographic}/gu, '').replace(/\uFE0F/gu, '').replace(/\u200D/gu, '').replace(/\u20E3/gu, '').replace(/ {2,}/g, ' ').trim()
const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const filtrosIniciales = { texto: '', tipo: '', desde: '', hasta: '' }

type Props = {
  notificaciones: NotificacionCliente[]
  cargando: boolean
  errorCarga: boolean
  errorLectura: string
  reintentar: () => void
  marcarLeida: (id: string) => void
}

export default function NotificacionesCliente({
  notificaciones, cargando, errorCarga, errorLectura, reintentar, marcarLeida,
}: Props) {
  const [filtros, cambiarFiltros] = useState(filtrosIniciales)

  if (cargando) return <p className="avisos-estado" role="status">Cargando notificaciones…</p>
  if (errorCarga) return (
    <div className="avisos-estado" role="alert">
      <p>No se pudieron cargar las notificaciones.</p>
      <button type="button" className="cliente-btn-secundario" onClick={reintentar}>Reintentar</button>
    </div>
  )
  if (notificaciones.length === 0) return <p className="avisos-estado">Aún no tienes notificaciones.</p>

  const terminos = normalizar(filtros.texto).trim().split(/\s+/).filter(Boolean)
  const filtraFechas = Boolean(filtros.desde || filtros.hasta)
  const rangoInvalido = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta)
  const filtrosActivos = Boolean(terminos.length || filtros.tipo || filtraFechas)
  const grupos: Partial<Record<(typeof categorias)[number]['id'], NotificacionCliente[]>> = {}
  let total = 0
  for (const aviso of notificaciones) {
    if (rangoInvalido) break
    const categoria = aviso.referencia_tipo === 'solicitud_servicio' || aviso.referencia_tipo === 'solicitud_traslado'
      ? 'servicio'
      : categoriaPorTipo.get(aviso.tipo?.trim().toLowerCase()) ?? 'general'
    if (filtros.tipo && filtros.tipo !== categoria) continue
    if (terminos.length) {
      const contenido = normalizar(`${aviso.titulo} ${aviso.mensaje}`)
      if (!terminos.every(termino => contenido.includes(termino))) continue
    }
    if (filtraFechas) {
      const instante = new Date(aviso.created_at)
      if (!aviso.created_at || Number.isNaN(instante.valueOf())) continue
      const dia = fechaActualHotel(instante)
      if ((filtros.desde && dia < filtros.desde) || (filtros.hasta && dia > filtros.hasta)) continue
    }
    const grupo = grupos[categoria] ??= []
    grupo.push(aviso)
    total++
  }

  return (
    <div className="avisos-grupos">
      <div className="avisos-filtros" role="search" aria-label="Buscar notificaciones">
        <label className="avisos-filtro-texto">
          Buscar notificaciones
          <input type="search" placeholder="Título, mensaje o código de reserva" value={filtros.texto}
            onChange={e => cambiarFiltros({ ...filtros, texto: e.target.value })} />
        </label>
        <label>
          Tipo de aviso
          <select value={filtros.tipo} onChange={e => cambiarFiltros({ ...filtros, tipo: e.target.value })}>
            <option value="">Todos los tipos</option>
            {categorias.map(({ id, titulo }) => <option value={id} key={id}>{titulo}</option>)}
          </select>
        </label>
        <label>
          Desde
          <input type="date" value={filtros.desde} aria-invalid={rangoInvalido || undefined}
            onChange={e => cambiarFiltros({ ...filtros, desde: e.target.value })} />
        </label>
        <label>
          Hasta
          <input type="date" value={filtros.hasta} aria-invalid={rangoInvalido || undefined}
            onChange={e => cambiarFiltros({ ...filtros, hasta: e.target.value })} />
        </label>
        <div className="avisos-filtros-pie">
          <span role="status">{rangoInvalido ? 'La fecha final debe ser igual o posterior a la inicial.' : `${total} ${total === 1 ? 'resultado' : 'resultados'}`}</span>
          {filtrosActivos && <button type="button" className="cliente-btn-secundario" onClick={() => cambiarFiltros(filtrosIniciales)}>Limpiar filtros</button>}
        </div>
      </div>
      {errorLectura && <p className="avisos-estado" role="alert">{errorLectura}</p>}
      {!rangoInvalido && total === 0 && <p className="avisos-estado">No encontramos avisos con esos filtros.</p>}
      {categorias.map(({ id, titulo }) => {
        const avisos = grupos[id]
        if (!avisos?.length) return null
        const pendientes = avisos.filter(aviso => !aviso.leida).length
        return (
          <section className="avisos-grupo" aria-label={titulo} data-categoria={id} key={id}>
            <header className="avisos-grupo-cabecera">
              <h2>{titulo}</h2>
              <span>{pendientes > 0 ? `${pendientes} sin leer` : `${avisos.length} ${avisos.length === 1 ? 'aviso' : 'avisos'}`}</span>
            </header>
            <ul className="avisos-lista">
              {avisos.map(aviso => {
                const fecha = new Date(aviso.created_at)
                const contenido = (
                  <>
                    <span className="aviso-titulo">{limpiarTexto(aviso.titulo) || 'Notificación'}</span>
                    <span className="aviso-mensaje">{limpiarTexto(aviso.mensaje)}</span>
                    {!Number.isNaN(fecha.valueOf()) && <time dateTime={aviso.created_at}>{fechaLocal.format(fecha)}</time>}
                  </>
                )
                return (
                  <li key={aviso.id}>
                    {aviso.leida ? <div className="aviso-tarjeta">{contenido}</div> : (
                      <button className="aviso-tarjeta aviso-nuevo" type="button" onClick={() => marcarLeida(aviso.id)}>
                        {contenido}
                        <span className="aviso-accion">Marcar como leída</span>
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
