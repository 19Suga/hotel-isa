import { useCallback, useEffect, useRef, useState } from 'react'
import PersonalLayout from '../../components/PersonalLayout'
import './operacionesPersonal.css'
import { executeRpc } from '../../repositories/rpcRepository'
import { actualizarArticuloInventario, asignarAveriaMantenimiento, crearArticuloInventario, listarArticulosInventario, listarColaMantenimiento, listarMovimientosInventario, registrarAveriaMantenimiento, registrarMovimientoInventario } from '../../services/mantenimientoInventarioService'
import type { IncidenciaMantenimiento } from '../../services/mantenimientoInventarioService'
import { obtenerClaveOperacion, validarMovimientoInventario } from '../../utils/inventarioMantenimiento'
import { useAuth } from '../../context/AuthContext'
import { getHabitaciones } from '../../services/api'

type Personal = { id: string; nombre: string; cargo: string; estado?: string }
type Movimiento = { id: string; articulo_nombre: string; tipo: string; cantidad: number; stock_nuevo: number; motivo: string | null; created_at: string; incidencia_id: string | null; actor_usuario_id: string }
const estilo: React.CSSProperties = { padding: 10, border: '1px solid #55472c', background: '#17171c', color: '#f1eee7', borderRadius: 6 }

export default function MantenimientoInventario() {
  const { perfil } = useAuth()
  const administra = ['Administrador', 'Supervisor', 'Gerente'].includes(perfil?.rol ?? '')
  const puedeReportar = ['Administrador','Supervisor','Gerente','Recepcionista','Mantenimiento','Housekeeping'].includes(perfil?.rol ?? '')
  const [pestana, setPestana] = useState<'mantenimiento' | 'inventario'>('mantenimiento')
  const [tareas, setTareas] = useState<IncidenciaMantenimiento[]>([])
  const [articulos, setArticulos] = useState<Awaited<ReturnType<typeof listarArticulosInventario>>>([])
  const [personal, setPersonal] = useState<Personal[]>([])
  const [movimientos, setMovimientos] = useState<Movimiento[]>([])
  const [historial, setHistorial] = useState<Record<string, Array<{id:string;estado_nuevo:string;actuacion:string|null;actor_usuario_id:string|null;created_at:string}>>>({})
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [cargando, setCargando] = useState(false)
  const movimientoLock = useRef(false)
  const clavesMovimiento = useRef(new Map<string,string>())
  const [nuevo, setNuevo] = useState({ titulo: '', descripcion: '', subcategoria: '', prioridad: 'media', ubicacion: '' })
  const [nuevoArticulo, setNuevoArticulo] = useState({ nombre: '', categoria: '', unidad: '', stockMinimo: '' })
  const [articuloEditando, setArticuloEditando] = useState<string|null>(null)
  const [soluciones, setSoluciones] = useState<Record<string,string>>({})
  const [observaciones, setObservaciones] = useState<Record<string,string>>({})
  const [movimientoActivo, setMovimientoActivo] = useState<{ articuloId:string; tipo:'entrada'|'salida'|'ajuste'; stock:number } | null>(null)
  const [cantidadMovimiento, setCantidadMovimiento] = useState('')
  const [motivoMovimiento, setMotivoMovimiento] = useState('')
  const cargar = useCallback(async () => {
    setCargando(true); setError('')
    try {
      const [queue, stock, history, team] = await Promise.all([
        listarColaMantenimiento(), listarArticulosInventario(), listarMovimientosInventario(),
        executeRpc('rpc_get_todo_personal').catch(() => []),
      ])
      setTareas(queue); setArticulos(stock); setMovimientos(history as Movimiento[]); setPersonal((team as Personal[]).filter(x => x.cargo === 'Mantenimiento' && x.estado === 'activo'))
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar los datos operativos.') }
    finally { setCargando(false) }
  }, [])
  useEffect(() => { void cargar() }, [cargar])

  const registrar = async () => {
    setError(''); setMensaje('')
    try {
      const habitaciones = await getHabitaciones() as {id:string;numero:string}[]
      const hab = habitaciones.find(x => x.numero === nuevo.ubicacion)
      await registrarAveriaMantenimiento(nuevo.titulo, nuevo.descripcion, nuevo.subcategoria, nuevo.prioridad, hab?.id ?? null, hab ? null : nuevo.ubicacion)
      setNuevo({ titulo: '', descripcion: '', subcategoria: '', prioridad: 'media', ubicacion: '' }); setMensaje('Avería registrada.'); await cargar()
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo registrar la avería.') }
  }
  const asignar = async (id: string, personalId: string) => { try { await asignarAveriaMantenimiento(id, personalId); await cargar() } catch(e) { setError(e instanceof Error ? e.message : 'No se pudo asignar.') } }
  const estado = async (t: IncidenciaMantenimiento, nuevoEstado: string) => {
    const solucion = soluciones[t.id] ?? ''
    if (nuevoEstado === 'resuelta' && !solucion.trim()) { setError('La solución aplicada es obligatoria para finalizar.'); return }
    try { await executeRpc('rpc_mantenimiento_actualizar', { p_incidencia_id: t.id, p_estado: nuevoEstado, p_observacion: observaciones[t.id] || null, p_solucion: solucion || null }); await cargar() }
    catch(e) { setError(e instanceof Error ? e.message : 'No se pudo actualizar la tarea.') }
  }
  const verHistorial = async (id: string) => { try { const rows = await executeRpc('rpc_mantenimiento_historial', { p_incidencia_id: id }); setHistorial({...historial,[id]: rows as Array<{id:string;estado_nuevo:string;actuacion:string|null;actor_usuario_id:string|null;created_at:string}>}) } catch(e) { setError(e instanceof Error ? e.message : 'No se pudo consultar el historial.') } }
  const guardarArticulo = async () => {
    try {
      if (articuloEditando) {
        const actual=articulos.find(a=>a.id===articuloEditando)
        await actualizarArticuloInventario(articuloEditando,nuevoArticulo.nombre,nuevoArticulo.categoria,nuevoArticulo.unidad,actual?.descripcion??null,nuevoArticulo.stockMinimo?Number(nuevoArticulo.stockMinimo):null,actual?.activo??true)
        setArticuloEditando(null);setMensaje('Artículo actualizado; el stock se cambia mediante movimientos.')
      } else {
        await crearArticuloInventario(nuevoArticulo.nombre, nuevoArticulo.categoria, nuevoArticulo.unidad, null, null, nuevoArticulo.stockMinimo ? Number(nuevoArticulo.stockMinimo) : null)
        setMensaje('Artículo creado sin asignar stock inicial.')
      }
      setNuevoArticulo({nombre:'',categoria:'',unidad:'',stockMinimo:''}); await cargar()
    }
    catch(e) { setError(e instanceof Error ? e.message : 'No se pudo crear el artículo.') }
  }
  const mover = async (articuloId: string, tipo: 'entrada'|'salida'|'ajuste', cantidad: number, stock: number) => {
    if (movimientoLock.current) return
    const motivo = motivoMovimiento
    const validacion = validarMovimientoInventario(tipo, cantidad, stock, motivo)
    if (!validacion.valido) { setError(validacion.error ?? 'Movimiento no válido.'); return }
    const operation=JSON.stringify([articuloId,tipo,cantidad,motivo]); const clave=obtenerClaveOperacion(clavesMovimiento.current,operation,()=>crypto.randomUUID()); movimientoLock.current=true
    try { await registrarMovimientoInventario(articuloId, tipo, cantidad, motivo, clave); clavesMovimiento.current.delete(operation); setMovimientoActivo(null); setCantidadMovimiento(''); setMotivoMovimiento(''); await cargar() }
    catch(e) { setError(e instanceof Error ? e.message : 'No se pudo registrar el movimiento. Reintenta la misma operación.') }
    finally { movimientoLock.current=false }
  }

  if (/Could not find the function public\.rpc_|relation .+ does not exist/i.test(error)) {
    return <PersonalLayout titulo="Mantenimiento e inventario" subtitulo="Averías, asignaciones y trazabilidad de existencias">
      <div className="operacion-personal">
        <section role="status">
          <h2>Módulo no disponible</h2>
          <p>Las operaciones de mantenimiento e inventario aún no están instaladas en este proyecto de Supabase. No se han registrado cambios.</p>
          <button type="button" onClick={() => void cargar()}>Reintentar</button>
        </section>
      </div>
    </PersonalLayout>
  }

  return <PersonalLayout titulo="Mantenimiento e inventario" subtitulo="Averías, asignaciones y trazabilidad de existencias">
    <div className="operacion-personal">
    <div style={{display:'flex',gap:8,marginBottom:16}}><button style={estilo} onClick={()=>setPestana('mantenimiento')}>Mantenimiento</button><button style={estilo} onClick={()=>setPestana('inventario')}>Inventario</button><button style={estilo} onClick={()=>void cargar()} disabled={cargando}>Actualizar</button></div>
    {error && <p role="alert" style={{color:'#f88'}}>{error}</p>}{mensaje && <p role="status">{mensaje}</p>}
    {pestana==='mantenimiento' ? <>
      <h2>Averías abiertas</h2>
      {puedeReportar && <section style={{display:'grid',gap:8,maxWidth:720,marginBottom:22}}><h3>Registrar avería</h3>
        <input aria-label="Título de avería" placeholder="Título" value={nuevo.titulo} onChange={e=>setNuevo({...nuevo,titulo:e.target.value})} style={estilo}/>
        <textarea aria-label="Descripción de avería" placeholder="Descripción" value={nuevo.descripcion} onChange={e=>setNuevo({...nuevo,descripcion:e.target.value})} style={estilo}/>
        <select aria-label="Tipo de problema" value={nuevo.subcategoria} onChange={e=>setNuevo({...nuevo,subcategoria:e.target.value})} style={estilo}><option value="">Tipo de problema…</option>{['Ascensores','Iluminación','Sistemas eléctricos','Sistemas de agua','Equipos dañados'].map(x=><option key={x}>{x}</option>)}</select>
        <select aria-label="Prioridad" value={nuevo.prioridad} onChange={e=>setNuevo({...nuevo,prioridad:e.target.value})} style={estilo}>{['baja','media','alta','critica'].map(x=><option key={x}>{x}</option>)}</select>
        <input aria-label="Habitación o área" placeholder="Número de habitación o nombre del área/equipo" value={nuevo.ubicacion} onChange={e=>setNuevo({...nuevo,ubicacion:e.target.value})} style={estilo}/><button onClick={()=>void registrar()}>Registrar</button>
      </section>}
      {tareas.map(t=><article key={t.id} style={{...estilo,marginBottom:10,display:'grid',gap:8}}><strong>{t.codigo} · {t.titulo}</strong><span>{t.habitacion_num ? `Habitación ${t.habitacion_num}` : t.area_afectada} · {t.subcategoria} · {t.prioridad} · {t.estado}</span><p>{t.descripcion}</p>
        {administra && !['resuelta','cerrada'].includes(t.estado) && <select aria-label={`Asignar ${t.codigo}`} defaultValue={t.asignado_a_id ?? ''} onChange={e=>e.target.value&&void asignar(t.id,e.target.value)}><option value="">Asignar técnico…</option>{personal.map(p=><option key={p.id} value={p.id}>{p.nombre}</option>)}</select>}
        {t.estado==='asignada' && <button onClick={()=>void estado(t,'en_proceso')}>Iniciar trabajo</button>}{t.estado==='en_proceso' && <button onClick={()=>void estado(t,'pendiente')}>Marcar pendiente</button>}{t.estado==='pendiente' && <button onClick={()=>void estado(t,'en_proceso')}>Reanudar trabajo</button>}{['en_proceso','pendiente'].includes(t.estado) && <><input aria-label={`Observación ${t.codigo}`} placeholder="Observación de trabajo" value={observaciones[t.id]??''} onChange={e=>setObservaciones({...observaciones,[t.id]:e.target.value})} style={estilo}/><input aria-label={`Solución ${t.codigo}`} placeholder="Solución aplicada para finalizar" value={soluciones[t.id]??''} onChange={e=>setSoluciones({...soluciones,[t.id]:e.target.value})} style={estilo}/><button onClick={()=>void estado(t,'resuelta')}>Finalizar con solución</button></>}
        <small>Responsable: {t.asignado_a ?? 'Sin asignar'}</small><button onClick={()=>void verHistorial(t.id)}>Ver historial</button>{historial[t.id]?.map(h=><small key={h.id}>{new Date(h.created_at).toLocaleString()} · {h.estado_nuevo} · {h.actuacion} · usuario {h.actor_usuario_id}</small>)}
      </article>)}{!cargando&&!tareas.length&&<p>No hay averías abiertas.</p>}
    </> : <>
      <h2>Catálogo y existencias</h2>
      {administra && <section style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:16}}>{(['nombre','categoria','unidad','stockMinimo'] as const).map(k=><input key={k} aria-label={k} placeholder={k==='stockMinimo'?'Stock mínimo (opcional)':k} value={nuevoArticulo[k]} onChange={e=>setNuevoArticulo({...nuevoArticulo,[k]:e.target.value})} style={estilo}/>)}<button onClick={()=>void guardarArticulo()}>{articuloEditando?'Guardar artículo':'Crear artículo'}</button>{articuloEditando&&<button onClick={()=>{setArticuloEditando(null);setNuevoArticulo({nombre:'',categoria:'',unidad:'',stockMinimo:''})}}>Cancelar edición</button>}</section>}
      {articulos.map(a=><article key={a.id} style={{...estilo,marginBottom:8,display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}><strong>{a.nombre}</strong><span>{a.categoria} · {a.stock_actual} {a.unidad_medida}{a.stock_minimo!==null?` · mínimo configurado ${a.stock_minimo}`:''}</span>{a.stock_minimo!==null&&a.stock_actual<=a.stock_minimo&&<strong role="alert" style={{color:'#ffb86c'}}>Stock en o bajo el mínimo configurado</strong>}{administra&&<><button onClick={()=>{setArticuloEditando(a.id);setNuevoArticulo({nombre:a.nombre,categoria:a.categoria,unidad:a.unidad_medida,stockMinimo:a.stock_minimo===null?'':String(a.stock_minimo)})}}>Editar</button><button onClick={()=>setMovimientoActivo({articuloId:a.id,tipo:'entrada',stock:a.stock_actual})}>Entrada</button><button onClick={()=>setMovimientoActivo({articuloId:a.id,tipo:'salida',stock:a.stock_actual})}>Salida</button><button onClick={()=>setMovimientoActivo({articuloId:a.id,tipo:'ajuste',stock:a.stock_actual})}>Ajustar</button></>}</article>)}
      {movimientoActivo&&<section role="dialog" aria-label="Registrar movimiento" style={{...estilo,display:'grid',gap:8,maxWidth:480}}><h3>{movimientoActivo.tipo==='ajuste'?'Ajustar stock':`Registrar ${movimientoActivo.tipo}`}</h3><input aria-label="Cantidad del movimiento" type="number" min={movimientoActivo.tipo==='ajuste'?0:0.001} step="any" value={cantidadMovimiento} onChange={e=>setCantidadMovimiento(e.target.value)} placeholder={movimientoActivo.tipo==='ajuste'?'Nuevo stock contado':'Cantidad'} style={estilo}/><input aria-label="Motivo del movimiento" value={motivoMovimiento} onChange={e=>setMotivoMovimiento(e.target.value)} placeholder={movimientoActivo.tipo==='ajuste'?'Motivo obligatorio':'Motivo opcional'} style={estilo}/><button onClick={()=>void mover(movimientoActivo.articuloId,movimientoActivo.tipo,Number(cantidadMovimiento),movimientoActivo.stock)}>Confirmar movimiento</button><button onClick={()=>setMovimientoActivo(null)}>Cancelar</button></section>}
      <h3>Movimientos recientes</h3>{movimientos.map(m=><p key={m.id}>{new Date(m.created_at).toLocaleString()} · {m.articulo_nombre} · {m.tipo} {m.cantidad} → {m.stock_nuevo} · usuario {m.actor_usuario_id}{m.incidencia_id?` · avería ${m.incidencia_id}`:''} {m.motivo}</p>)}
    </>}
    </div>
  </PersonalLayout>
}
