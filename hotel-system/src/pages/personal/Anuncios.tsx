import { useCallback, useEffect, useState } from 'react'
import PersonalLayout from '../../components/PersonalLayout'
import { executeRpc } from '../../repositories/rpcRepository'
import {
  archivarComunicadoPersonal,
  crearComunicadoPersonal,
  obtenerComunicadosPersonalAdmin,
  obtenerDestinatariosComunicado,
  type AudienciaComunicado,
  type ComunicadoPersonal,
  type DestinatarioComunicado,
} from '../../services/comunicacionPersonalService'

type Empleado = { id: string; nombre: string; area: string | null; rol: string | null }
const ROLES = ['Administrador', 'Recepcionista', 'Housekeeping', 'Caja', 'Supervisor', 'Seguridad', 'Mantenimiento', 'Cocinero', 'Mesero', 'Lavandería', 'Gerente', 'Empleado']

export default function Anuncios() {
  const [items, setItems] = useState<ComunicadoPersonal[]>([])
  const [empleados, setEmpleados] = useState<Empleado[]>([])
  const [audiencia, setAudiencia] = useState<AudienciaComunicado>('todo_personal')
  const [titulo, setTitulo] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [rol, setRol] = useState('')
  const [area, setArea] = useState('')
  const [personalIds, setPersonalIds] = useState<string[]>([])
  const [expiracion, setExpiracion] = useState('')
  const [destinatarios, setDestinatarios] = useState<Record<string, DestinatarioComunicado[]>>({})
  const [cargando, setCargando] = useState(true)
  const [procesando, setProcesando] = useState(false)
  const [error, setError] = useState('')
  const [exito, setExito] = useState('')

  const cargar = useCallback(async () => {
    setError('')
    try {
      const [comunicados, personal] = await Promise.all([
        obtenerComunicadosPersonalAdmin(),
        executeRpc('rpc_get_empleados_detalle') as Promise<Empleado[]>,
      ])
      setItems(comunicados)
      setEmpleados(personal ?? [])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los comunicados internos.')
    } finally { setCargando(false) }
  }, [])

  useEffect(() => { void cargar() }, [cargar])

  const publicar = async () => {
    setError(''); setExito(''); setProcesando(true)
    try {
      await crearComunicadoPersonal({ titulo, mensaje, audiencia, rol, area, personalIds, fechaExpiracion: expiracion || null })
      setTitulo(''); setMensaje(''); setArea(''); setRol(''); setPersonalIds([]); setExpiracion('')
      setExito('Comunicado registrado para sus destinatarios.')
      await cargar()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo publicar el comunicado.')
    } finally { setProcesando(false) }
  }

  const verDestinatarios = async (id: string) => {
    try {
      const rows = await obtenerDestinatariosComunicado(id)
      setDestinatarios((current) => ({ ...current, [id]: rows }))
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo consultar la lectura.') }
  }

  const archivar = async (id: string) => {
    setError(''); setProcesando(true)
    try { await archivarComunicadoPersonal(id); await cargar() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo archivar el comunicado.') }
    finally { setProcesando(false) }
  }

  const areas = Array.from(new Set(empleados.map((employee) => employee.area).filter((value): value is string => Boolean(value?.trim())))).sort()

  return <PersonalLayout titulo="Comunicados internos" subtitulo="Mensajes dirigidos al personal del hotel">
    <main style={{ display: 'grid', gap: 22, maxWidth: 1100, margin: '0 auto' }}>
      <section style={card}>
        <h2 style={heading}>Crear comunicado</h2>
        <p style={muted}>Este canal es exclusivo para empleados. Los anuncios públicos para huéspedes siguen en su módulo correspondiente.</p>
        <label style={label}>Título<input aria-label="Título" value={titulo} onChange={(event) => setTitulo(event.target.value)} style={input} maxLength={160} /></label>
        <label style={label}>Mensaje<textarea aria-label="Mensaje" value={mensaje} onChange={(event) => setMensaje(event.target.value)} style={{ ...input, minHeight: 100 }} maxLength={5000} /></label>
        <div style={row}>
          <label style={label}>Destinatarios<select aria-label="Destinatarios" value={audiencia} onChange={(event) => setAudiencia(event.target.value as AudienciaComunicado)} style={input}>
            <option value="todo_personal">Todo el personal</option><option value="area">Por área</option><option value="rol">Por rol</option><option value="empleados">Empleados seleccionados</option>
          </select></label>
          {audiencia === 'area' && <label style={label}>Área<select aria-label="Área" value={area} onChange={(event) => setArea(event.target.value)} style={input}><option value="">Selecciona un área</option>{areas.map((value) => <option key={value}>{value}</option>)}</select></label>}
          {audiencia === 'rol' && <label style={label}>Rol<select aria-label="Rol" value={rol} onChange={(event) => setRol(event.target.value)} style={input}><option value="">Selecciona un rol</option>{ROLES.map((value) => <option key={value}>{value}</option>)}</select></label>}
          <label style={label}>Vence (opcional)<input aria-label="Fecha de vencimiento" type="date" value={expiracion} onChange={(event) => setExpiracion(event.target.value)} style={input} /></label>
        </div>
        {audiencia === 'empleados' && <fieldset style={{ ...input, maxHeight: 180, overflow: 'auto' }}><legend>Empleados</legend>{empleados.map((employee) => <label key={employee.id} style={{ display: 'block', padding: 4 }}><input type="checkbox" checked={personalIds.includes(employee.id)} onChange={(event) => setPersonalIds((current) => event.target.checked ? [...current, employee.id] : current.filter((id) => id !== employee.id))} /> {employee.nombre} · {employee.area ?? employee.rol ?? 'Personal'}</label>)}</fieldset>}
        {error && <p role="alert" style={{ color: '#ff8b8b' }}>{error}</p>}{exito && <p role="status" style={{ color: '#85d7a1' }}>{exito}</p>}
        <button type="button" disabled={procesando} onClick={() => void publicar()} style={button}>{procesando ? 'Guardando…' : 'Publicar comunicado'}</button>
      </section>

      <section style={{ display: 'grid', gap: 12 }}>
        <h2 style={heading}>Historial y lectura</h2>
        {cargando ? <p style={muted}>Cargando comunicados…</p> : items.length === 0 ? <p style={muted}>Aún no hay comunicados internos.</p> : items.map((item) => <article key={item.id} style={card}>
          <div style={row}><div style={{ flex: 1 }}><strong>{item.titulo}</strong><p style={muted}>{item.mensaje}</p></div><span>{item.archivado ? 'Archivado' : item.fecha_expiracion && item.fecha_expiracion < new Date().toISOString().slice(0, 10) ? 'Vencido' : 'Vigente'}</span></div>
          <p style={muted}>Audiencia: {item.audiencia} · Lecturas: {item.leidos ?? 0}/{item.destinatarios ?? 0} · {new Date(item.created_at).toLocaleString()}</p>
          <div style={row}><button type="button" onClick={() => void verDestinatarios(item.id)} style={buttonSecondary}>Consultar destinatarios y lectura</button>{!item.archivado && <button type="button" disabled={procesando} onClick={() => void archivar(item.id)} style={buttonSecondary}>Archivar</button>}</div>
          {destinatarios[item.id]?.map((person) => <p key={person.personal_id} style={muted}>{person.nombre} · {person.area ?? person.rol ?? 'Personal'} · {person.leido ? `Leído ${person.leido_en ? new Date(person.leido_en).toLocaleString() : ''}` : 'Sin leer'}</p>)}
        </article>)}
      </section>
    </main>
  </PersonalLayout>
}

const card: React.CSSProperties = { background: '#15151b', border: '1px solid rgba(212,175,106,.18)', borderRadius: 12, padding: 18 }
const heading: React.CSSProperties = { color: '#e8d5ae', fontSize: '1.1rem', marginBottom: 8 }
const muted: React.CSSProperties = { color: 'rgba(240,236,228,.62)', fontSize: '.78rem', lineHeight: 1.55, margin: '6px 0 12px' }
const label: React.CSSProperties = { display: 'grid', gap: 6, color: '#d6cfc4', fontSize: '.78rem', margin: '12px 0' }
const input: React.CSSProperties = { background: '#1d1c24', color: '#f0ece4', border: '1px solid rgba(212,175,106,.2)', padding: 10, borderRadius: 7, width: '100%' }
const row: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }
const button: React.CSSProperties = { background: '#d4af6a', border: 0, borderRadius: 7, padding: '10px 16px', fontWeight: 700, cursor: 'pointer' }
const buttonSecondary: React.CSSProperties = { background: '#25232d', color: '#e8d5ae', border: '1px solid rgba(212,175,106,.25)', borderRadius: 7, padding: '8px 12px', cursor: 'pointer' }
