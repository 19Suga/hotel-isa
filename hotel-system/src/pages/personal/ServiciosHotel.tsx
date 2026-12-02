import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import PersonalLayout from '../../components/PersonalLayout'
import './operacionesPersonal.css'
import { executeRpc as rpc } from '../../repositories/rpcRepository'
import { actualizarServicio, actualizarTraslado, asignarServicio, asignarTraslado, solicitarTrasladoInterno } from '../../services/serviciosTrasladosService'

type Evento = { estado_anterior: string | null; estado_nuevo: string; observacion: string | null; actor_nombre?: string | null; created_at: string }
type Solicitud = { id: string; codigo: string; servicio_nombre: string; servicio_tipo: string; descripcion: string | null; estado: string; personal_id: string | null; responsable: string | null; observaciones: string | null; created_at: string; historial: Evento[] }
type Traslado = { id: string; codigo: string; tipo: string; origen: string; destino: string; fecha_hora_solicitada: string; cantidad_pasajeros: number; informacion_vuelo: string | null; observaciones: string | null; contacto_nombre: string | null; contacto_telefono: string | null; estado: string; coordinador_personal_id: string | null; observacion_operativa: string | null; historial: Evento[] }
type Personal = { id: string; nombre: string; cargo: string; estado?: string }

const etiqueta = (estado: string) => ({ nueva: 'Nueva', asignada: 'Asignada', en_proceso: 'En proceso', pendiente: 'Pendiente', resuelta: 'Completada', cerrada: 'Cerrada' }[estado] ?? estado)

export default function ServiciosHotel() {
  const [tab, setTab] = useState<'servicios' | 'traslados'>('servicios')
  const [servicios, setServicios] = useState<Solicitud[]>([])
  const [traslados, setTraslados] = useState<Traslado[]>([])
  const [personal, setPersonal] = useState<Personal[]>([])
  const [asignaciones, setAsignaciones] = useState<Record<string, string>>({})
  const [observaciones, setObservaciones] = useState<Record<string, string>>({})
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [pendiente, setPendiente] = useState<string | null>(null)
  const operacionActiva = useRef(false)
  const [nuevoTraslado, setNuevoTraslado] = useState({ origen: '', destino: '', fechaHora: '', pasajeros: '1', observaciones: '' })

  const cargar = useCallback(async () => {
    setCargando(true); setError('')
    try {
      const [svc, trs, staff] = await Promise.all([
        rpc('rpc_solicitudes_servicio_operativas'),
        rpc('rpc_traslados_operativos'),
        rpc('rpc_get_todo_personal'),
      ])
      setServicios((svc as Solicitud[]) ?? [])
      setTraslados((trs as Traslado[]) ?? [])
      setPersonal(((staff as Personal[]) ?? []).filter(p => !p.estado || p.estado === 'activo'))
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar las solicitudes.') }
    finally { setCargando(false) }
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  const accion = async (id: string, tarea: () => Promise<void>, confirmacion: string): Promise<boolean> => {
    if (operacionActiva.current || pendiente) return false
    operacionActiva.current = true
    setPendiente(id); setError(''); setMensaje('')
    try { await tarea(); setMensaje(confirmacion); await cargar(); return true }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo actualizar la solicitud.'); return false }
    finally { operacionActiva.current = false; setPendiente(null) }
  }

  const crearTrasladoInterno = async (event: FormEvent) => {
    event.preventDefault()
    const pasajeros = Number(nuevoTraslado.pasajeros)
    const fechaHora = new Date(nuevoTraslado.fechaHora)
    if (!nuevoTraslado.origen.trim() || !nuevoTraslado.destino.trim() || !nuevoTraslado.fechaHora || !Number.isInteger(pasajeros) || pasajeros < 1 || Number.isNaN(fechaHora.valueOf())) {
      setError('Completa origen, destino, fecha/hora y pasajeros.'); return
    }
    const guardado = await accion('traslado-interno', () => solicitarTrasladoInterno({ ...nuevoTraslado, pasajeros, fechaHora: fechaHora.toISOString() }), 'Solicitud interna registrada.')
    if (guardado) setNuevoTraslado({ origen: '', destino: '', fechaHora: '', pasajeros: '1', observaciones: '' })
  }

  const cuerpo = (item: Solicitud | Traslado, tipo: 'servicio' | 'traslado') => {
    const esTraslado = tipo === 'traslado'
    const traslado = item as Traslado
    const servicio = item as Solicitud
    const asignado = esTraslado ? traslado.coordinador_personal_id : servicio.personal_id
    const observacion = observaciones[item.id] ?? ''
    const acciones: { estado: string; label: string }[] = item.estado === 'asignada'
      ? [{ estado: 'en_proceso', label: 'Comenzar atención' }]
      : item.estado === 'en_proceso'
        ? [{ estado: 'pendiente', label: 'Marcar pendiente' }, { estado: 'resuelta', label: esTraslado ? 'Marcar realizado' : 'Completar servicio' }]
        : item.estado === 'pendiente' ? [{ estado: 'en_proceso', label: 'Reanudar' }, { estado: 'resuelta', label: esTraslado ? 'Marcar realizado' : 'Completar servicio' }]
          : item.estado === 'resuelta' ? [{ estado: 'cerrada', label: 'Cerrar solicitud' }] : []
    return <article key={item.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 14, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><strong>{item.codigo} · {esTraslado ? `${traslado.origen} → ${traslado.destino}` : servicio.servicio_nombre}</strong><strong>{etiqueta(item.estado)}</strong></div>
      <p>{esTraslado ? `${new Date(traslado.fecha_hora_solicitada).toLocaleString()} · ${traslado.cantidad_pasajeros} pasajeros${traslado.tipo === 'interno_personal' ? ' · traslado interno' : ' · huésped'}` : `${servicio.servicio_tipo} · ${servicio.descripcion ?? 'Sin detalle adicional'}`}</p>
      {esTraslado && <p>{[traslado.informacion_vuelo && `Vuelo: ${traslado.informacion_vuelo}`, traslado.contacto_nombre && `Contacto: ${traslado.contacto_nombre}`, traslado.contacto_telefono, traslado.observaciones].filter(Boolean).join(' · ') || 'Sin información adicional.'}</p>}
      <p>Responsable: {esTraslado ? (traslado.coordinador_personal_id ? personal.find(p => p.id === traslado.coordinador_personal_id)?.nombre ?? 'Asignado' : 'Sin asignar') : servicio.responsable ?? 'Sin asignar'}</p>
      {!['resuelta', 'cerrada'].includes(item.estado) && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '12px 0' }}>
        <select aria-label={`Responsable ${item.codigo}`} value={asignado ?? ''} onChange={e => setAsignaciones(prev => ({ ...prev, [item.id]: e.target.value }))}>
          <option value="">Seleccionar responsable</option>{personal.map(p => <option key={p.id} value={p.id}>{p.nombre} · {p.cargo}</option>)}
        </select>
        <button disabled={!asignaciones[item.id] || asignaciones[item.id] === asignado || Boolean(pendiente)} onClick={() => void accion(item.id, () => esTraslado ? asignarTraslado(item.id, asignaciones[item.id], observacion) : asignarServicio(item.id, asignaciones[item.id], observacion), 'Responsable asignado.')}>Asignar / reasignar</button>
        {acciones.map(a => <button key={a.estado} disabled={Boolean(pendiente) || ((a.estado === 'pendiente' || a.estado === 'resuelta') && !observacion.trim())} onClick={() => void accion(item.id, () => esTraslado ? actualizarTraslado(item.id, a.estado, observacion) : actualizarServicio(item.id, a.estado, observacion), `Estado actualizado: ${etiqueta(a.estado)}.`)}>{a.label}</button>)}
        <input aria-label={`Observación ${item.codigo}`} placeholder="Observación requerida para pendiente/completar" value={observacion} onChange={e => setObservaciones(prev => ({ ...prev, [item.id]: e.target.value }))} />
      </div>}
      {item.historial?.length > 0 && <details><summary>Historial ({item.historial.length})</summary>{item.historial.map((ev, i) => <p key={`${item.id}-${i}`}>{new Date(ev.created_at).toLocaleString()} · {ev.actor_nombre ? `${ev.actor_nombre}: ` : ''}{ev.estado_anterior ? `${etiqueta(ev.estado_anterior)} → ` : ''}{etiqueta(ev.estado_nuevo)}{ev.observacion ? ` · ${ev.observacion}` : ''}</p>)}</details>}
    </article>
  }

  if (/Could not find the function public\.rpc_|relation .+ does not exist/i.test(error)) {
    return <PersonalLayout titulo="Servicios y traslados" subtitulo="Solicitudes de huéspedes y coordinación interna">
      <div className="operacion-personal">
        <section role="status">
          <h2>Módulo no disponible</h2>
          <p>Las operaciones de servicios y traslados aún no están instaladas en este proyecto de Supabase. No se ha registrado ningún traslado.</p>
          <button type="button" onClick={() => void cargar()}>Reintentar</button>
        </section>
      </div>
    </PersonalLayout>
  }

  return <PersonalLayout titulo="Servicios y traslados" subtitulo="Solicitudes de huéspedes y coordinación interna">
    <div className="operacion-personal">
    <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
      <button onClick={() => setTab('servicios')} aria-pressed={tab === 'servicios'}>Servicios ({servicios.length})</button>
      <button onClick={() => setTab('traslados')} aria-pressed={tab === 'traslados'}>Traslados ({traslados.length})</button>
      <button onClick={() => void cargar()}>Actualizar</button>
    </div>
    {error && <p role="alert">{error}</p>}{mensaje && <p role="status">{mensaje}</p>}
    <form onSubmit={e => void crearTrasladoInterno(e)} style={{ display: 'grid', gap: 8, maxWidth: 620, marginBottom: 18 }}>
      <h2>Coordinar traslado interno de personal</h2>
      {(['origen','destino'] as const).map(field => <label key={field}>{field === 'origen' ? 'Origen' : 'Destino'}<input required value={nuevoTraslado[field]} onChange={e => setNuevoTraslado(prev => ({ ...prev, [field]: e.target.value }))} /></label>)}
      <label>Fecha y hora<input required type="datetime-local" value={nuevoTraslado.fechaHora} onChange={e => setNuevoTraslado(prev => ({ ...prev, fechaHora: e.target.value }))} /></label>
      <label>Pasajeros<input required type="number" min="1" step="1" value={nuevoTraslado.pasajeros} onChange={e => setNuevoTraslado(prev => ({ ...prev, pasajeros: e.target.value }))} /></label>
      <label>Observaciones<input value={nuevoTraslado.observaciones} onChange={e => setNuevoTraslado(prev => ({ ...prev, observaciones: e.target.value }))} /></label>
      <button type="submit" disabled={Boolean(pendiente)}>{pendiente === 'traslado-interno' ? 'Registrando…' : 'Registrar traslado interno'}</button>
    </form>
    {cargando ? <p>Cargando solicitudes…</p> : tab === 'servicios'
      ? servicios.length ? servicios.map(s => cuerpo(s, 'servicio')) : <p>No hay solicitudes de servicios.</p>
      : traslados.length ? traslados.map(t => cuerpo(t, 'traslado')) : <p>No hay solicitudes de traslado.</p>}
    <div style={{ marginTop: 20 }}><strong>Catálogo actual</strong><p>Los servicios, descripciones, precios y condición de inclusión se muestran desde el catálogo del hotel; esta pantalla no crea tarifas ni horarios.</p></div>
    </div>
  </PersonalLayout>
}
