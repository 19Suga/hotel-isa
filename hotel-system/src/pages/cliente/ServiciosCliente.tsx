import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { crearSolicitudServicio, crearSolicitudTraslado, obtenerCatalogoServicios, obtenerMisSolicitudesServicio, obtenerMisTrasladosWeb, type ServicioCatalogo, type SolicitudServicio, type SolicitudTrasladoCliente } from '../../services/solicitudesHotelService'

const estados: Record<string, string> = { nueva: 'Nueva', asignada: 'Asignada', en_proceso: 'En proceso', pendiente: 'Pendiente', resuelta: 'Completada', cerrada: 'Cerrada' }

export default function ServiciosCliente() {
  const [catalogo, setCatalogo] = useState<ServicioCatalogo[]>([])
  const [solicitudes, setSolicitudes] = useState<SolicitudServicio[]>([])
  const [traslados, setTraslados] = useState<SolicitudTrasladoCliente[]>([])
  const [seleccion, setSeleccion] = useState('')
  const [detalle, setDetalle] = useState('')
  const [trasladoForm, setTrasladoForm] = useState({ origen: '', destino: '', fechaHora: '', pasajeros: '1', vuelo: '', observaciones: '', contactoNombre: '', contactoTelefono: '' })
  const [cargando, setCargando] = useState(true)
  const [actualizando, setActualizando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const envioActivo = useRef(false)

  const cargarSolicitudes = useCallback(async () => {
    setActualizando(true)
    try { const [items, trasladosItems] = await Promise.all([obtenerMisSolicitudesServicio(), obtenerMisTrasladosWeb()]); setSolicitudes(items); setTraslados(trasladosItems) }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar tus solicitudes.') }
    finally { setActualizando(false) }
  }, [])

  useEffect(() => {
    let activa = true
    Promise.all([obtenerCatalogoServicios(), obtenerMisSolicitudesServicio(), obtenerMisTrasladosWeb()])
      .then(([servicios, items, transferencias]) => { if (activa) { setCatalogo(servicios); setSolicitudes(items); setTraslados(transferencias) } })
      .catch(e => { if (activa) setError(e instanceof Error ? e.message : 'No se pudo cargar servicios.') })
      .finally(() => { if (activa) setCargando(false) })
    return () => { activa = false }
  }, [])

  const enviar = async (event: FormEvent) => {
    event.preventDefault()
    if (envioActivo.current || !seleccion) return
    envioActivo.current = true; setEnviando(true); setError(''); setMensaje('')
    try {
      await crearSolicitudServicio(seleccion, detalle.trim())
      setDetalle(''); setMensaje('Solicitud registrada. El seguimiento y las notificaciones aparecerán aquí.')
      await cargarSolicitudes()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo registrar la solicitud.') }
    finally { envioActivo.current = false; setEnviando(false) }
  }

  const enviarTraslado = async (event: FormEvent) => {
    event.preventDefault()
    const pasajeros = Number(trasladoForm.pasajeros)
    if (envioActivo.current || !trasladoForm.origen.trim() || !trasladoForm.destino.trim() || !trasladoForm.fechaHora || !Number.isInteger(pasajeros) || pasajeros < 1 || !trasladoForm.contactoNombre.trim() || !trasladoForm.contactoTelefono.trim()) {
      setError('Completa origen, destino, fecha/hora, pasajeros y contacto.'); return
    }
    envioActivo.current = true; setEnviando(true); setError(''); setMensaje('')
    try {
      await crearSolicitudTraslado({ ...trasladoForm, pasajeros, fechaHora: new Date(trasladoForm.fechaHora).toISOString() })
      setMensaje('Traslado registrado. Puedes consultar su estado e historial abajo.')
      setTrasladoForm(prev => ({ ...prev, observaciones: '', vuelo: '' }))
      await cargarSolicitudes()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo registrar el traslado.') }
    finally { envioActivo.current = false; setEnviando(false) }
  }

  return <main className="portal-seccion" style={{ maxWidth: 980, margin: '0 auto', padding: '32px 20px' }}>
    <Link to="/cliente/inicio">← Volver al inicio</Link>
    <h1>Servicios del hotel</h1>
    <p>El catálogo muestra las descripciones, precios y condiciones de inclusión configuradas por el hotel.</p>
    {error && <p role="alert">{error}</p>}{mensaje && <p role="status">{mensaje}</p>}
    {cargando ? <p role="status">Cargando catálogo y solicitudes…</p> : <>
      <form onSubmit={e => void enviar(e)} style={{ display: 'grid', gap: 12, maxWidth: 620 }}>
        <label>Servicio del catálogo
          <select required value={seleccion} onChange={e => setSeleccion(e.target.value)}>
            <option value="">Selecciona un servicio</option>
            {catalogo.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </label>
        {seleccion && (() => {
          const s = catalogo.find(item => item.id === seleccion)
          return s ? <div aria-live="polite"><strong>{s.nombre}</strong>{s.descripcion && <p>{s.descripcion}</p>}{s.incluido ? <p>Incluido según catálogo</p> : s.precio != null ? <p>Precio de catálogo: {Number(s.precio).toFixed(2)}</p> : <p>El catálogo no informa precio o condición de inclusión.</p>}</div> : null
        })()}
        <label>Detalle de la solicitud (opcional)
          <textarea maxLength={1000} value={detalle} onChange={e => setDetalle(e.target.value)} />
        </label>
        <button type="submit" disabled={!seleccion || enviando}>{enviando ? 'Enviando…' : 'Solicitar servicio'}</button>
      </form>
      <section aria-label="Historial de solicitudes">
        <h2>Mis solicitudes</h2>
        <button type="button" onClick={() => void cargarSolicitudes()} disabled={actualizando}>{actualizando ? 'Actualizando…' : 'Actualizar seguimiento'}</button>
        {solicitudes.length === 0 ? <p>Aún no tienes solicitudes.</p> : solicitudes.map(item => <article key={item.id} style={{ border: '1px solid #ccc', borderRadius: 8, padding: 14, marginTop: 12 }}>
          <h3>{item.codigo} · {item.servicio_nombre}</h3><strong>{estados[item.estado] ?? item.estado}</strong>
          {item.descripcion && <p>{item.descripcion}</p>}{item.responsable && <p>Responsable: {item.responsable}</p>}{item.observaciones && <p>Observación: {item.observaciones}</p>}
          <p>Registrada: {new Date(item.created_at).toLocaleString()}</p>
          <details><summary>Seguimiento e historial ({item.historial?.length ?? 0})</summary>{item.historial?.map(evento => <p key={evento.id}>{new Date(evento.created_at).toLocaleString()} · {evento.actor_nombre ? `${evento.actor_nombre}: ` : ''}{evento.estado_anterior ? `${estados[evento.estado_anterior] ?? evento.estado_anterior} → ` : ''}{estados[evento.estado_nuevo] ?? evento.estado_nuevo}{evento.observacion ? ` · ${evento.observacion}` : ''}</p>)}</details>
        </article>)}
      </section>
      <section aria-label="Solicitud de traslado">
        <h2>Traslado de huésped</h2>
        <p>Indica los puntos y datos solicitados. La solicitud no confirma vehículo, conductor ni disponibilidad.</p>
        <form onSubmit={e => void enviarTraslado(e)} style={{ display: 'grid', gap: 10, maxWidth: 620 }}>
          {([['Origen','origen'],['Destino','destino'],['Contacto','contactoNombre'],['Teléfono','contactoTelefono'],['Vuelo (si corresponde)','vuelo'],['Observaciones','observaciones']] as const).map(([label,key]) => <label key={key}>{label}<input value={trasladoForm[key]} onChange={e => setTrasladoForm(prev => ({ ...prev, [key]: e.target.value }))} required={key === 'origen' || key === 'destino' || key === 'contactoNombre' || key === 'contactoTelefono'} /></label>)}
          <label>Fecha y hora solicitadas<input type="datetime-local" value={trasladoForm.fechaHora} onChange={e => setTrasladoForm(prev => ({ ...prev, fechaHora: e.target.value }))} required /></label>
          <label>Pasajeros<input type="number" min="1" step="1" value={trasladoForm.pasajeros} onChange={e => setTrasladoForm(prev => ({ ...prev, pasajeros: e.target.value }))} required /></label>
          <button disabled={enviando}>{enviando ? 'Enviando…' : 'Solicitar traslado'}</button>
        </form>
        {traslados.map(t => <article key={t.id}><h3>{t.codigo} · {t.origen} → {t.destino}</h3><p>{estados[t.estado] ?? t.estado} · {new Date(t.fecha_hora_solicitada).toLocaleString()} · {t.cantidad_pasajeros} pasajero(s)</p><details><summary>Historial ({t.historial?.length ?? 0})</summary>{t.historial?.map(ev => <p key={ev.id}>{new Date(ev.created_at).toLocaleString()} · {ev.actor_nombre ? `${ev.actor_nombre}: ` : ''}{ev.estado_anterior ? `${estados[ev.estado_anterior] ?? ev.estado_anterior} → ` : ''}{estados[ev.estado_nuevo] ?? ev.estado_nuevo}{ev.observacion ? ` · ${ev.observacion}` : ''}</p>)}</details></article>)}
      </section>
    </>}
  </main>
}
