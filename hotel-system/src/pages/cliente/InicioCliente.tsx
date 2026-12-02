import React, { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../services/supabase'
import { getMisReservas, getMisNotificaciones, marcarNotificacionLeida, getHabitacionesDisponibles, actualizarPerfilUsuario, subirFotoUsuario, registrarPreCheckin, cancelarReservaCliente, enviarSolicitudCancelacionEmergencia, subirComprobanteEmergencia, crearResena, getResenasPublicas, subirFotoResena, modificarFechasReserva, getMisFavoritos, toggleFavorito, getPortadasHabitaciones } from '../../services/api'
import type { ResenaPublica, HabitacionFavorita } from '../../services/api'
import LoyaltyBadge from '../../components/LoyaltyBadge'
import TemaHotel from '../../components/TemaHotel'
import type { NivelFidelidad } from '../../types'
import { fechaActualHotel, nochesEntreFechas, vigenciaReserva } from '../../utils/vigenciaReserva'
import { validarFechasReserva } from '../../utils/validarFechasReserva'
import NotificacionesCliente, { type NotificacionCliente } from './NotificacionesCliente'
import EscalaResena from './EscalaResena'
import './clienteDetalles.css'
import './portalHuesped.css'
import CalendarioCliente from './CalendarioCliente'
import { guardarFotoYRecargarPerfil } from '../../utils/perfilFoto'


const PAISES = [
  'Argentina','Bolivia','Brasil','Chile','Colombia','Costa Rica','Cuba','Ecuador',
  'El Salvador','España','Guatemala','Honduras','México','Nicaragua','Panamá',
  'Paraguay','Perú','Puerto Rico','República Dominicana','Uruguay','Venezuela',
  'Estados Unidos','Canadá','Alemania','Francia','Italia','Reino Unido','Portugal',
  'Japón','China','Australia','Otro',
]


const estadoReservaConfig: Record<string, { bg: string; text: string; label: string }> = {
  pendiente:   { bg: 'rgba(212,175,106,0.12)', text: '#d4af6a', label: 'Pendiente'  },
  confirmada:  { bg: 'rgba(82,201,122,0.12)',  text: '#52c97a', label: 'Confirmada' },
  en_estadia:  { bg: 'rgba(106,184,212,0.12)', text: '#6ab8d4', label: 'En estadía' },
  finalizada:  { bg: 'rgba(150,150,160,0.12)', text: '#9696a0', label: 'Finalizada' },
  cancelada:   { bg: 'rgba(212,100,100,0.12)', text: '#d46464', label: 'Cancelada'  },
  no_show:     { bg: 'rgba(177,164,147,0.12)', text: '#d3c4b4', label: 'No se presentó' },
}

const fechaEstadia = new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const totalEstadia = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const formatearFechaEstadia = (fecha: string) => {
  const dia = new Date(`${fecha}T00:00:00Z`)
  return Number.isNaN(dia.valueOf()) ? 'Sin fecha' : fechaEstadia.format(dia)
}

type Reserva = {
  reserva_id: string
  codigo_reserva: string
  fecha_entrada: string
  fecha_salida: string
  estado: string
  total_estimado: number
  habitacion_numero: string
  tipo_habitacion: string
  noches: number
  cantidad_adultos: number
  cantidad_ninos: number
}

type ReservaEnListado = { reserva: Reserva; estado: ReturnType<typeof vigenciaReserva> }

type Habitacion = {
  id: string
  habitacion_id?: string
  numero: string
  nombre_tipo: string
  descripcion: string
  capacidad_adultos: number
  precio: number
  precio_base?: number
  numero_camas: number
  tipo_cama: string
  servicios?: string
}

const imagenesHabitacion: Record<string, string> = {
  'Suite':        'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=600&q=80',
  'Familiar':     'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600&q=80',
  'Matrimonial':  'https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=600&q=80',
  'Doble':        'https://images.unsplash.com/photo-1540518614846-7eded433c457?w=600&q=80',
  'Individual':   'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?w=600&q=80',
}

const InicioCliente = () => {
  const { perfil, cerrarSesion, recargarPerfilConEstado } = useAuth()
  const [errorSesion, setErrorSesion] = useState(false)
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [visible, setVisible] = useState(false)
  const [notifAbiertas, setNotifAbiertas] = useState(false)
  const [parametros] = useSearchParams()
  const [seccion, setSeccion] = useState<'inicio' | 'habitaciones' | 'favoritos' | 'reservas' | 'notificaciones' | 'perfil'>(
    parametros.get('seccion') === 'reservas' ? 'reservas' : 'inicio',
  )
  const [reservas, setReservas] = useState<Reserva[]>([])
  const [notificaciones, setNotificaciones] = useState<NotificacionCliente[]>([])
  const [habitaciones, setHabitaciones] = useState<Habitacion[]>([])
  const [cargandoReservas, setCargandoReservas] = useState(true)
  const [cargandoNotif, setCargandoNotif] = useState(true)
  const [errorCargaNotif, setErrorCargaNotif] = useState(false)
  const [errorLecturaNotif, setErrorLecturaNotif] = useState('')
  const [cargandoHabs, setCargandoHabs] = useState(false)
  const [portadas, setPortadas] = useState<Record<string, string>>({})
  const [tiposDestacados, setTiposDestacados] = useState<{ nombre: string; descripcion: string | null; capacidad_adultos: number; precio_base: number }[]>([])
  const [fechaEntrada, setFechaEntrada] = useState('')
  const [fechaSalida, setFechaSalida] = useState('')
  const [adultos, setAdultos] = useState(1)
  const [ninos, setNinos] = useState(0)
  // Perfil editable
  const [editandoPerfil, setEditandoPerfil] = useState(false)
  const [perfilForm, setPerfilForm] = useState({
    nombre: '', telefono: '', ciudad: '', pais: '',
    tipoDocumento: '', numeroDocumento: '', nacionalidad: '',
    fechaNacimiento: '', direccion: '',
  })
  const [guardandoPerfil, setGuardandoPerfil] = useState(false)
  const [perfilGuardadoPendiente, setPerfilGuardadoPendiente] = useState(false)
  const [errorPerfil, setErrorPerfil] = useState<string | null>(null)
  const [fotoSubiendo, setFotoSubiendo] = useState(false)
  const [fotoError, setFotoError] = useState<string | null>(null)
  const [fotoGuardadaPendiente, setFotoGuardadaPendiente] = useState<string | null>(null)
  const operacionFotoActiva = useRef(false)
  // Pre check-in modal
  const [modalPreCheckin, setModalPreCheckin] = useState<string | null>(null)
  const [pcHora, setPcHora] = useState('')
  const [pcObs, setPcObs] = useState('')
  const [pcEnviando, setPcEnviando] = useState(false)
  const [pcExito, setPcExito] = useState(false)
  const [pcError, setPcError] = useState('')
  const [errorReservas, setErrorReservas] = useState(false)
  // Cancelación normal
  const [modalCancelar, setModalCancelar] = useState<{ id: string; codigo: string } | null>(null)
  const [cancelMotivo, setCancelMotivo] = useState('')
  const [cancelando, setCancelando] = useState(false)
  const [cancelExito, setCancelExito] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)
  // Cancelación de emergencia
  const [modalEmergencia, setModalEmergencia] = useState<{ id: string; codigo: string } | null>(null)
  const [emerMotivo, setEmerMotivo] = useState('')
  const [emerFile, setEmerFile] = useState<File | null>(null)
  const [emerEnviando, setEmerEnviando] = useState(false)
  const [emerExito, setEmerExito] = useState(false)
  const [emerError, setEmerError] = useState<string | null>(null)
  const emerFileRef = useRef<HTMLInputElement>(null)

  // Reseña
  const [modalResena, setModalResena] = useState<{ id: string; codigo: string } | null>(null)
  const [resenaCal, setResenaCal] = useState(5)
  const [resenaCalLimpieza, setResenaCalLimpieza] = useState(0)
  const [resenaCalAtencion, setResenaCalAtencion] = useState(0)
  const [resenaCalUbicacion, setResenaCalUbicacion] = useState(0)
  const [resenaCalPrecio, setResenaCalPrecio] = useState(0)
  const [resenaTitulo, setResenaTitulo] = useState('')
  const [resenaComentario, setResenaComentario] = useState('')
  const [resenaEnviando, setResenaEnviando] = useState(false)
  const [resenaExito, setResenaExito] = useState(false)
  const [resenaError, setResenaError] = useState<string | null>(null)
  const [reservasConResena, setReservasConResena] = useState<Set<string>>(new Set())
  const [resenasPublicas, setResenasPublicas] = useState<ResenaPublica[]>([])
  const [estadoResenasPublicas, setEstadoResenasPublicas] = useState<'cargando' | 'error' | 'lista'>('cargando')
  const [favoritos, setFavoritos] = useState<HabitacionFavorita[]>([])
  const [favoritosIds, setFavoritosIds] = useState<Set<string>>(new Set())
  const [toggling, setToggling] = useState<string | null>(null)
  const [modalCambioPass, setModalCambioPass] = useState(false)
  const [cpNueva, setCpNueva] = useState('')
  const [cpConfirmar, setCpConfirmar] = useState('')
  const [cpError, setCpError] = useState<string | null>(null)
  const [cpExito, setCpExito] = useState(false)
  const [cpCargando, setCpCargando] = useState(false)
  const [resenaFoto, setResenaFoto] = useState<File | null>(null)
  const [resenaFotoPreview, setResenaFotoPreview] = useState<string | null>(null)
  const resenaFotoRef = useRef<HTMLInputElement>(null)
  const resenaEncabezadoRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (!modalResena) return
    const anterior = document.activeElement
    resenaEncabezadoRef.current?.focus()
    return () => {
      if (anterior instanceof HTMLElement && anterior.isConnected) anterior.focus()
    }
  }, [modalResena])

  useEffect(() => {
    if (modalResena && resenaFotoPreview) return () => URL.revokeObjectURL(resenaFotoPreview)
  }, [modalResena, resenaFotoPreview])


  // Modificar fechas
  const [modalModFechas, setModalModFechas] = useState<{ id: string; codigo: string; fechaEntrada: string; fechaSalida: string; tipo: string; habitacionNumero: string | null } | null>(null)
  const [modFechaEntrada, setModFechaEntrada] = useState('')
  const [modFechaSalida, setModFechaSalida] = useState('')
  const [modConfirmado, setModConfirmado] = useState<{ noches: number; nuevo_total: number } | null>(null)
  const [modEnviando, setModEnviando] = useState(false)
  const [modError, setModError] = useState<string | null>(null)
  const [modExito, setModExito] = useState(false)

  async function cargarResenasPublicas() {
    setEstadoResenasPublicas('cargando')
    try {
      setResenasPublicas(await getResenasPublicas())
      setEstadoResenasPublicas('lista')
    } catch {
      setEstadoResenasPublicas('error')
    }
  }

  async function cargarDatos() {
    setErrorReservas(false)
    setCargandoReservas(true)
    setCargandoNotif(true)
    setErrorCargaNotif(false)
    try {
      const [reservasData, notifData] = await Promise.allSettled([
        getMisReservas(),
        getMisNotificaciones(),
      ])
      void supabase
        .from('tipos_habitacion')
        .select('nombre, descripcion, capacidad_adultos, precio_base')
        .eq('activo', true)
        .order('precio_base', { ascending: true })
        .limit(3)
        .then(({ data }) => { if (data) setTiposDestacados(data) }, () => {})
      if (reservasData.status === 'fulfilled') setReservas(reservasData.value as Reserva[])
      else setErrorReservas(true)
      if (notifData.status === 'fulfilled') setNotificaciones(notifData.value as NotificacionCliente[])
      else setErrorCargaNotif(true)
      void cargarResenasPublicas()
      getMisFavoritos().then(favs => {
        setFavoritos(favs)
        setFavoritosIds(new Set(favs.map(f => f.habitacion_id)))
      }).catch(() => {})
      getPortadasHabitaciones().then(portadasData => {
        const map: Record<string, string> = {}
        portadasData.forEach(p => { map[p.habitacion_id] = p.url })
        setPortadas(map)
      }).catch(() => {})
    } catch (err) {
      console.error(err)
      setErrorReservas(true)
    } finally {
      setCargandoReservas(false)
      setCargandoNotif(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 100)
    cargarDatos()
    return () => clearTimeout(t)
  }, [])

  const buscarHabitaciones = async () => {
    if (fechaEntrada < fechaActualHotel() || !nochesEntreFechas(fechaEntrada, fechaSalida)) return
    try {
      setCargandoHabs(true)
      setSeccion('habitaciones')
      const [data, portadasData] = await Promise.all([
        getHabitacionesDisponibles(fechaEntrada, fechaSalida),
        getPortadasHabitaciones(),
      ])
      setHabitaciones(data as Habitacion[])
      const portadasMap: Record<string, string> = {}
      portadasData.forEach(p => { portadasMap[p.habitacion_id] = p.url })
      setPortadas(portadasMap)
    } catch (err) {
      console.error(err)
    } finally {
      setCargandoHabs(false)
    }
  }

  const handleMarcarLeida = async (id: string) => {
    setErrorLecturaNotif('')
    try {
      await marcarNotificacionLeida(id)
      setNotificaciones(prev => prev.map(aviso => aviso.id === id ? { ...aviso, leida: true } : aviso))
    } catch {
      setErrorLecturaNotif('No se pudo marcar la notificación como leída. Intenta de nuevo.')
    }
  }

  const handleCerrarSesion = async () => {
    setErrorSesion(false)
    try {
      await cerrarSesion()
      navigate('/login')
    } catch {
      setErrorSesion(true)
    }
  }

  const handleAbrirEditar = () => {
    setPerfilForm({
      nombre:          perfil?.nombre_completo  ?? '',
      telefono:        perfil?.telefono         ?? '',
      ciudad:          perfil?.ciudad           ?? '',
      pais:            perfil?.pais             ?? '',
      tipoDocumento:   perfil?.tipo_documento   ?? '',
      numeroDocumento: perfil?.numero_documento ?? '',
      nacionalidad:    perfil?.nacionalidad     ?? '',
      fechaNacimiento: perfil?.fecha_nacimiento ?? '',
      direccion:       perfil?.direccion        ?? '',
    })
    setPerfilGuardadoPendiente(false)
    setErrorPerfil(null)
    setFotoError(null)
    setEditandoPerfil(true)
  }

  const handleGuardarPerfil = async () => {
    if (guardandoPerfil) return
    if (perfilGuardadoPendiente) {
      setGuardandoPerfil(true)
      try {
        const resultado = await recargarPerfilConEstado()
        if (!resultado.exitoso) {
          setErrorPerfil('Los cambios ya se guardaron, pero todavía no se pudo actualizar el perfil. Reintenta la consulta.')
          return
        }
        setPerfilGuardadoPendiente(false)
        setErrorPerfil(null)
        setEditandoPerfil(false)
      } finally {
        setGuardandoPerfil(false)
      }
      return
    }
    if (!perfil) return
    setGuardandoPerfil(true)
    setErrorPerfil(null)
    try {
      await actualizarPerfilUsuario({
        usuarioId:       perfil.usuario_id,
        nombreCompleto:  perfilForm.nombre,
        telefono:        perfilForm.telefono,
        ciudad:          perfilForm.ciudad,
        pais:            perfilForm.pais,
        tipoDocumento:   perfilForm.tipoDocumento,
        numeroDocumento: perfilForm.numeroDocumento,
        nacionalidad:    perfilForm.nacionalidad,
        fechaNacimiento: perfilForm.fechaNacimiento || null,
        direccion:       perfilForm.direccion,
      })
      const resultado = await recargarPerfilConEstado()
      if (!resultado.exitoso) {
        setPerfilGuardadoPendiente(true)
        setErrorPerfil('Cambios guardados correctamente, pero no se pudo actualizar el perfil. Reintenta la consulta; no volveremos a enviar los cambios.')
        return
      }
      setEditandoPerfil(false)
    } catch (err) {
      console.error('[perfil]', err)
      setErrorPerfil('No se pudieron guardar los cambios. Revisa los datos e inténtalo nuevamente.')
    } finally {
      setGuardandoPerfil(false)
    }
  }

  const handleFotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !perfil?.usuario_id || operacionFotoActiva.current || fotoGuardadaPendiente) return
    operacionFotoActiva.current = true
    setFotoSubiendo(true)
    setFotoError(null)
    try {
      const resultado = await guardarFotoYRecargarPerfil(
        () => subirFotoUsuario(perfil.usuario_id, file),
        recargarPerfilConEstado,
      )
      if (!resultado.exitoso) {
        setFotoGuardadaPendiente(resultado.fotoUrl)
        setFotoError('La foto se guardó, pero no se pudo actualizar el perfil. Reintenta solo la lectura.')
        return
      }
      setFotoGuardadaPendiente(null)
    } catch {
      setFotoError('No se pudo guardar la foto en el perfil. Inténtalo nuevamente.')
    } finally {
      operacionFotoActiva.current = false
      setFotoSubiendo(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const reintentarLecturaFoto = async () => {
    if (!fotoGuardadaPendiente || operacionFotoActiva.current) return
    operacionFotoActiva.current = true
    setFotoSubiendo(true)
    setFotoError(null)
    try {
      const resultado = await recargarPerfilConEstado()
      if (!resultado.exitoso) {
        setFotoError('La foto ya se guardó, pero el perfil todavía no pudo actualizarse. Puedes reintentar la lectura.')
        return
      }
      setFotoGuardadaPendiente(null)
    } finally {
      operacionFotoActiva.current = false
      setFotoSubiendo(false)
    }
  }

  const handleEnviarPreCheckin = async () => {
    if (!modalPreCheckin) return
    if (!estadoActualReserva(modalPreCheckin)?.puedePreCheckin || !perfil?.cliente_id) {
      setPcError('El pre check-in ya no está disponible para esta reserva.')
      return
    }
    setPcEnviando(true)
    setPcError('')
    try {
      await registrarPreCheckin({ reservaId: modalPreCheckin, clienteId: perfil.cliente_id, horaEstimadaLlegada: pcHora || undefined, observaciones: pcObs || undefined })
      setPcExito(true)
    } catch {
      setPcError('No se pudo enviar el pre check-in. Verifica que la reserva siga vigente e inténtalo de nuevo.')
    } finally {
      setPcEnviando(false)
    }
  }

  // ── helpers cancelación ──────────────────────────────────
  const estadoActualReserva = (reservaId: string) => {
    const reserva = reservas.find(r => r.reserva_id === reservaId)
    return reserva && vigenciaReserva(reserva.estado, reserva.fecha_entrada)
  }

  const handleCancelarReserva = async () => {
    if (!modalCancelar || !cancelMotivo.trim()) return
    if (!estadoActualReserva(modalCancelar.id)?.puedeCancelar) {
      setCancelError('La cancelación directa ya no está disponible para esta reserva.')
      return
    }
    setCancelando(true); setCancelError(null)
    try {
      await cancelarReservaCliente(modalCancelar.id, cancelMotivo)
      setReservas(prev => prev.map(r => r.reserva_id === modalCancelar.id ? { ...r, estado: 'cancelada' } : r))
      setCancelExito(true)
    } catch (err: unknown) {
      setCancelError(err instanceof Error ? err.message : 'No se pudo cancelar')
    } finally { setCancelando(false) }
  }

  const handleEnviarEmergencia = async () => {
    if (!modalEmergencia || !emerMotivo.trim() || !perfil) return
    if (!estadoActualReserva(modalEmergencia.id)?.puedeSolicitarCancelacion) {
      setEmerError('La solicitud de emergencia ya no está disponible para esta reserva.')
      return
    }
    setEmerEnviando(true); setEmerError(null)
    try {
      const comprobanteRuta = emerFile ? await subirComprobanteEmergencia(perfil.usuario_id, emerFile) : undefined
      await enviarSolicitudCancelacionEmergencia({
        usuarioId: perfil.usuario_id,
        reservaId: modalEmergencia.id,
        codigoReserva: modalEmergencia.codigo,
        motivo: emerMotivo,
        comprobanteRuta,
      })
      setEmerExito(true)
    } catch (err: unknown) {
      setEmerError(err instanceof Error ? err.message : 'No se pudo enviar la solicitud')
    } finally { setEmerEnviando(false) }
  }

  const abrirModalResena = (reservaId: string, codigoReserva: string) => {
    setModalResena({ id: reservaId, codigo: codigoReserva })
    setResenaCal(5); setResenaCalLimpieza(0); setResenaCalAtencion(0)
    setResenaCalUbicacion(0); setResenaCalPrecio(0)
    setResenaTitulo(''); setResenaComentario('')
    setResenaFoto(null); setResenaFotoPreview(null)
    setResenaExito(false); setResenaError(null)
  }

  const handleEnviarResena = async () => {
    if (resenaEnviando || !modalResena) return
    const calificacionesValidas = [resenaCal, resenaCalLimpieza, resenaCalAtencion, resenaCalUbicacion, resenaCalPrecio]
      .every((valor, indice) => Number.isInteger(valor) && (indice === 0 ? valor >= 1 : valor === 0 || valor >= 1) && valor <= 5)
    if (!calificacionesValidas) {
      setResenaError('Selecciona una calificación general entre 1 y 5. Las valoraciones individuales son opcionales.')
      return
    }
    if (resenaTitulo.length > 100 || resenaComentario.length > 600) {
      setResenaError('El título admite hasta 100 caracteres y el comentario hasta 600.')
      return
    }
    setResenaEnviando(true); setResenaError(null)
    try {
      let fotoUrl: string | undefined
      if (resenaFoto && perfil) {
        try {
          fotoUrl = await subirFotoResena(perfil.usuario_id, resenaFoto)
        } catch (fotoErr: unknown) {
          const msg = fotoErr instanceof Error ? fotoErr.message : 'Error al subir la foto'
          setResenaError(`No se pudo subir la foto: ${msg}. Puedes enviar la reseña sin foto o intentar con otra imagen.`)
          setResenaEnviando(false)
          return
        }
      }
      await crearResena({
        reservaId:    modalResena.id,
        calificacion: resenaCal,
        titulo:       resenaTitulo.trim()    || undefined,
        comentario:   resenaComentario.trim() || undefined,
        calLimpieza:  resenaCalLimpieza  || undefined,
        calAtencion:  resenaCalAtencion  || undefined,
        calUbicacion: resenaCalUbicacion || undefined,
        calPrecio:    resenaCalPrecio    || undefined,
        fotoUrl,
      })
      setResenaExito(true)
      setReservasConResena(prev => new Set([...prev, modalResena.id]))
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      setResenaError(msg.includes('duplicada') || msg.includes('unique') ? 'Ya dejaste una reseña para esta reserva.' : 'No se pudo enviar la reseña. Intenta de nuevo.')
    } finally { setResenaEnviando(false) }
  }

  const handleCambiarPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (cpNueva.length < 8) { setCpError('La contraseña debe tener al menos 8 caracteres.'); return }
    if (cpNueva !== cpConfirmar) { setCpError('Las contraseñas no coinciden.'); return }
    setCpError(null)
    setCpCargando(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: cpNueva })
      if (error) throw new Error(error.message)
      setCpExito(true)
      setCpNueva('')
      setCpConfirmar('')
    } catch (e: unknown) {
      setCpError(e instanceof Error ? e.message : 'Error al cambiar contraseña')
    } finally {
      setCpCargando(false)
    }
  }

  const handleToggleFavorito = async (habitacionId: string) => {
    if (toggling) return
    setToggling(habitacionId)
    try {
      const esFavorito = await toggleFavorito(habitacionId)
      setFavoritosIds(prev => {
        const next = new Set(prev)
        if (esFavorito) next.add(habitacionId)
        else next.delete(habitacionId)
        return next
      })
      // Recargar lista completa para tener los detalles actualizados
      getMisFavoritos().then(setFavoritos).catch(() => {})
    } catch { /* silencioso */ }
    finally { setToggling(null) }
  }

  const abrirModFechas = (r: Reserva) => {
    setModalModFechas({ id: r.reserva_id, codigo: r.codigo_reserva, fechaEntrada: r.fecha_entrada, fechaSalida: r.fecha_salida, tipo: r.tipo_habitacion, habitacionNumero: r.habitacion_numero || null })
    setModFechaEntrada(r.fecha_entrada)
    setModFechaSalida(r.fecha_salida)
    setModConfirmado(null)
    setModError(null)
    setModExito(false)
  }

  const handleConfirmarModFechas = async () => {
    if (!modalModFechas || !modFechaEntrada || !modFechaSalida) return
    const rango = validarFechasReserva(modFechaEntrada, modFechaSalida)
    if (!estadoActualReserva(modalModFechas.id)?.vigente || !rango.validas) {
      setModError(rango.error ?? 'Selecciona fechas válidas para una reserva vigente.')
      return
    }
    setModEnviando(true); setModError(null); setModConfirmado(null)
    try {
      const seSolapaConRangoActual = modFechaEntrada < modalModFechas.fechaSalida
        && modFechaSalida > modalModFechas.fechaEntrada
      const cambioFechas = modFechaEntrada !== modalModFechas.fechaEntrada
        || modFechaSalida !== modalModFechas.fechaSalida
      if (cambioFechas && !seSolapaConRangoActual && modalModFechas.habitacionNumero) {
        const disponibles = await getHabitacionesDisponibles(modFechaEntrada, modFechaSalida)
        if (!disponibles.some((habitacion: Habitacion) => habitacion.numero === modalModFechas.habitacionNumero)) {
          throw new Error('La habitación asignada ya no está disponible para esas fechas. Selecciona otro rango o contacta a recepción.')
        }
      }
      const resultado = await modificarFechasReserva({
        reservaId:    modalModFechas.id,
        fechaEntrada: modFechaEntrada,
        fechaSalida:  modFechaSalida,
      })
      setModConfirmado(resultado)
      setModExito(true)
      // Recargar reservas para reflejar los cambios
      const nuevasReservas = await getMisReservas()
      setReservas(nuevasReservas as Reserva[])
    } catch (err: unknown) {
      const msg = err instanceof Error
        ? err.message
        : (err as { message?: string })?.message ?? 'No se pudo modificar la reserva'
      setModError(msg)
    } finally { setModEnviando(false) }
  }

  const handleReservar = (h: Habitacion) => {
    navigate('/cliente/reservar', {
      state: {
        habitacionId: h.habitacion_id ?? h.id,
        fechaEntrada,
        fechaSalida,
        adultos,
        precio: h.precio ?? h.precio_base ?? 0,
        nombreHab: `${h.nombre_tipo} — Hab. ${h.numero}`,
      },
    })
  }

  const noLeidas = notificaciones.filter(n => !n.leida).length
  const datosNotificaciones = {
    notificaciones, cargando: cargandoNotif, errorCarga: errorCargaNotif,
    errorLectura: errorLecturaNotif, reintentar: cargarDatos, marcarLeida: handleMarcarLeida,
  }
  const proximaReserva = reservas.find(r => r.estado === 'en_estadia' || (r.estado === 'confirmada' && vigenciaReserva(r.estado, r.fecha_entrada).vigente))

  const getImagenHab = (tipo: string) =>
    imagenesHabitacion[tipo] ??
    'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=600&q=80'

  const getImagenHabReal = (habitacionId: string, tipo: string) =>
    portadas[habitacionId] ?? getImagenHab(tipo)

  const hoyHotel = fechaActualHotel()
  const proximasReservas: ReservaEnListado[] = []
  const historialReservas: ReservaEnListado[] = []
  if (seccion === 'reservas') {
    for (const reserva of reservas) {
      const estado = vigenciaReserva(reserva.estado, reserva.fecha_entrada, hoyHotel)
      const grupo = estado.vigente || reserva.estado === 'en_estadia' ? proximasReservas : historialReservas
      grupo.push({ reserva, estado })
    }
  }
  const gruposReservas = [
    { titulo: 'Próximas y en curso', items: proximasReservas },
    { titulo: 'Historial', items: historialReservas },
  ]

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=Montserrat:wght@300;400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .cli-root { min-height: 100vh; background: #0a0a0c; font-family: 'Montserrat', sans-serif; color: #f0ece4; }
        .cli-nav { position: sticky; top: 0; z-index: 100; height: 64px; background: rgba(10,10,12,0.9); backdrop-filter: blur(16px); border-bottom: 1px solid rgba(212,175,106,0.1); display: flex; align-items: center; padding: 0 28px; gap: 20px; }
        .cli-nav-logo { font-family: 'Cormorant Garamond', serif; font-size: 1.4rem; font-weight: 400; color: #d4af6a; letter-spacing: 0.15em; cursor: pointer; white-space: nowrap; }
        .cli-nav-links { display: flex; gap: 4px; flex: 1; justify-content: center; }
        @media (max-width: 700px) { .cli-nav-links { display: none; } }
        .cli-nav-link { padding: 8px 14px; border-radius: 8px; font-size: 0.75rem; font-weight: 400; color: rgba(240,236,228,0.5); cursor: pointer; transition: all 0.2s; letter-spacing: 0.04em; border: none; background: transparent; font-family: 'Montserrat', sans-serif; }
        .cli-nav-link:hover { color: #f0ece4; background: rgba(255,255,255,0.04); }
        .cli-nav-link.activo { color: #d4af6a; background: rgba(212,175,106,0.1); }
        .cli-nav-right { display: flex; align-items: center; gap: 10px; margin-left: auto; }
        .notif-btn { height: 36px; padding: 0 10px; color: #e0cfb3; font: inherit; font-size: .71rem; border-radius: 4px; background: rgba(255,255,255,0.04); border: 1px solid rgba(212,175,106,0.2); cursor: pointer; position: relative; transition: background 0.2s; }
        .notif-btn:hover { background: rgba(212,175,106,0.1); }
        .notif-badge { position: absolute; top: -4px; right: -4px; min-width: 18px; height: 18px; background: #e05252; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 0.6rem; font-weight: 700; color: #fff; border: 2px solid #0a0a0c; padding: 0 3px; }
        .cli-avatar { width: 34px; height: 34px; border-radius: 50%; background: linear-gradient(135deg, #1a1a2e, #2a2a4e); border: 1.5px solid rgba(212,175,106,0.4); display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 600; color: #d4af6a; cursor: pointer; transition: border-color 0.2s; }
        .cli-avatar:hover { border-color: #d4af6a; }
        .hero { position: relative; min-height: 520px; display: flex; align-items: center; overflow: hidden; }
        .hero-bg { position: absolute; inset: 0; background: linear-gradient(135deg, rgba(10,10,12,0.85) 0%, rgba(10,10,12,0.5) 50%, rgba(10,10,12,0.8) 100%), url('https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1400&q=80') center/cover no-repeat; transform: ${visible ? 'scale(1)' : 'scale(1.05)'}; transition: transform 2s cubic-bezier(0.16,1,0.3,1); }
        .hero-content { position: relative; z-index: 2; padding: 60px 40px; max-width: 680px; opacity: ${visible ? '1' : '0'}; transform: translateY(${visible ? '0' : '24px'}); transition: all 1s cubic-bezier(0.16,1,0.3,1) 0.3s; }
        .hero-eyebrow { font-size: 0.68rem; font-weight: 500; letter-spacing: 0.22em; text-transform: uppercase; color: #d4af6a; margin-bottom: 16px; display: flex; align-items: center; gap: 10px; }
        .hero-eyebrow::before { content: ''; display: inline-block; width: 24px; height: 1px; background: #d4af6a; }
        .hero-title { font-family: 'Cormorant Garamond', serif; font-size: clamp(2.4rem, 5vw, 3.8rem); font-weight: 300; line-height: 1.1; color: #f0ece4; margin-bottom: 16px; }
        .hero-title em { font-style: italic; color: #d4af6a; }
        .hero-sub { font-size: 0.85rem; font-weight: 300; color: rgba(240,236,228,0.55); line-height: 1.6; margin-bottom: 32px; }
        .buscador { background: rgba(15,15,18,0.9); backdrop-filter: blur(12px); border: 1px solid rgba(212,175,106,0.2); border-radius: 14px; padding: 20px 24px; display: flex; gap: 16px; align-items: flex-end; flex-wrap: wrap; }
        .buscador-field { display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 120px; }
        .buscador-field label { font-size: 0.6rem; font-weight: 600; letter-spacing: 0.16em; text-transform: uppercase; color: rgba(240,236,228,0.35); }
        .buscador-input { background: rgba(255,255,255,0.05); border: 1px solid rgba(212,175,106,0.2); border-radius: 8px; padding: 10px 12px; font-family: 'Montserrat', sans-serif; font-size: 0.82rem; font-weight: 300; color: #f0ece4; outline: none; transition: border-color 0.3s; width: 100%; }
        .buscador-input:focus { border-color: rgba(212,175,106,0.5); }
        .buscador-input-num { background: rgba(255,255,255,0.05); border: 1px solid rgba(212,175,106,0.2); border-radius: 8px; padding: 10px 12px; font-family: 'Montserrat', sans-serif; font-size: 0.82rem; color: #f0ece4; outline: none; width: 100%; transition: border-color 0.3s; }
        .btn-buscar { padding: 12px 24px; background: linear-gradient(135deg, #c9a84c, #d4af6a); border: none; border-radius: 8px; font-family: 'Montserrat', sans-serif; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.15em; text-transform: uppercase; color: #0a0a0a; cursor: pointer; transition: opacity 0.2s, transform 0.15s; white-space: nowrap; }
        .btn-buscar:hover:not(:disabled) { opacity: 0.9; transform: translateY(-1px); }
        .btn-buscar:disabled { opacity: 0.4; cursor: not-allowed; }
        .cli-main { padding: 48px 28px; max-width: 1200px; margin: 0 auto; }
        .proxima-reserva { background: linear-gradient(135deg, rgba(212,175,106,0.08) 0%, rgba(212,175,106,0.03) 100%); border: 1px solid rgba(212,175,106,0.2); border-radius: 16px; padding: 24px 28px; margin-bottom: 48px; display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
        .proxima-left { display: flex; align-items: center; gap: 20px; }
        .proxima-icon { width: 52px; height: 52px; border-radius: 12px; background: rgba(212,175,106,0.12); border: 1px solid rgba(212,175,106,0.25); display: flex; align-items: center; justify-content: center; font-size: 1.3rem; flex-shrink: 0; }
        .proxima-eyebrow { font-size: 0.62rem; font-weight: 600; letter-spacing: 0.18em; text-transform: uppercase; color: #d4af6a; margin-bottom: 4px; }
        .proxima-titulo { font-family: 'Cormorant Garamond', serif; font-size: 1.3rem; color: #f0ece4; font-weight: 400; }
        .proxima-detalle { font-size: 0.75rem; color: rgba(240,236,228,0.45); margin-top: 2px; }
        .proxima-right { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
        .proxima-stat { text-align: center; padding: 10px 16px; background: rgba(255,255,255,0.04); border-radius: 10px; border: 1px solid rgba(255,255,255,0.06); }
        .proxima-stat-val { font-family: 'Cormorant Garamond', serif; font-size: 1.4rem; color: #d4af6a; line-height: 1; }
        .proxima-stat-label { font-size: 0.6rem; color: rgba(240,236,228,0.3); letter-spacing: 0.08em; margin-top: 2px; }
        .seccion-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
        .seccion-eyebrow { font-size: 0.62rem; font-weight: 600; letter-spacing: 0.2em; text-transform: uppercase; color: #d4af6a; margin-bottom: 4px; }
        .seccion-titulo { font-family: 'Cormorant Garamond', serif; font-size: 1.6rem; font-weight: 300; color: #f0ece4; }
        .btn-ver-todo { font-size: 0.72rem; font-weight: 500; color: rgba(240,236,228,0.4); background: none; border: none; cursor: pointer; font-family: 'Montserrat', sans-serif; letter-spacing: 0.06em; transition: color 0.2s; padding: 6px 12px; border-radius: 6px; }
        .btn-ver-todo:hover { color: #d4af6a; }
        .hab-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 20px; margin-bottom: 56px; }
        .hab-card { background: #13131a; border: 1px solid rgba(212,175,106,0.1); border-radius: 14px; overflow: hidden; cursor: pointer; transition: all 0.3s; }
        .hab-card:hover { border-color: rgba(212,175,106,0.3); transform: translateY(-4px); box-shadow: 0 20px 40px rgba(0,0,0,0.3); }
        .hab-img-wrap { overflow: hidden; position: relative; height: 180px; }
        .hab-img { width: 100%; height: 100%; object-fit: cover; transition: transform 0.4s; }
        .hab-card:hover .hab-img { transform: scale(1.04); }
        .hab-tipo-badge { position: absolute; top: 12px; left: 12px; background: rgba(10,10,12,0.75); backdrop-filter: blur(8px); border: 1px solid rgba(212,175,106,0.3); padding: 4px 10px; border-radius: 20px; font-size: 0.62rem; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: #d4af6a; }
        .hab-body { padding: 18px 20px; }
        .hab-nombre { font-family: 'Cormorant Garamond', serif; font-size: 1.3rem; font-weight: 400; color: #f0ece4; margin-bottom: 6px; }
        .hab-desc { font-size: 0.75rem; color: rgba(240,236,228,0.45); line-height: 1.5; margin-bottom: 14px; }
        .hab-footer { display: flex; align-items: center; justify-content: space-between; }
        .hab-precio { font-family: 'Cormorant Garamond', serif; font-size: 1.3rem; color: #d4af6a; }
        .hab-precio span { font-size: 0.65rem; font-family: 'Montserrat', sans-serif; color: rgba(240,236,228,0.3); font-weight: 300; }
        .hab-cap { font-size: 0.68rem; color: rgba(240,236,228,0.35); }
        .btn-reservar { padding: 8px 16px; background: linear-gradient(135deg, #c9a84c, #d4af6a); border: none; border-radius: 6px; font-family: 'Montserrat', sans-serif; font-size: 0.65rem; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: #0a0a0a; cursor: pointer; transition: opacity 0.2s; }
        .btn-reservar:hover { opacity: 0.85; }
        .reservas-lista { display: flex; flex-direction: column; gap: 12px; margin-bottom: 56px; }
        .reservas-cliente { max-width: 1080px; }
        .reservas-cabecera { margin-bottom: 32px; }
        .reservas-cabecera h1 { color: #f2ece3; font: 500 clamp(2.1rem, 4vw, 3rem)/1.04 'Cormorant Garamond', serif; }
        .reservas-cabecera p { color: #b9afa3; font-size: .83rem; margin-top: 10px; line-height: 1.5; }
        .reservas-grupo + .reservas-grupo { margin-top: 32px; }
        .reservas-grupo h2 { color: #d9c8af; font-size: .82rem; font-weight: 600; margin-bottom: 12px; }
        .res-card { background: #171617; border: 1px solid #403931; border-radius: 8px; padding: 20px 24px; }
        .res-encabezado { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
        .res-encabezado h3 { color: #eee2d3; font-size: .92rem; font-weight: 600; }
        .res-encabezado p { color: #b9afa3; font-size: .78rem; margin-top: 5px; }
        .res-estado { flex-shrink: 0; border-radius: 4px; padding: 5px 9px; font-size: .70rem; font-weight: 600; color: #d9c8af; }
        .res-datos { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; border-top: 1px solid #362f2b; margin-top: 16px; padding-top: 14px; }
        .res-datos dt { color: #b9afa3; font-size: .70rem; }
        .res-datos dd { color: #f2ece3; font-size: .83rem; margin: 5px 0 0; }
        .res-acciones { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 18px; }
        .res-acciones button { border: 1px solid #675743; background: transparent; color: #eed8b4; border-radius: 4px; padding: 8px 11px; font: inherit; font-size: .76rem; cursor: pointer; }
        .res-acciones button:hover { background: #332b23; }
        .res-acciones button:focus-visible { outline: 2px solid #e2c494; outline-offset: 2px; }
        .res-acciones .res-accion-cancelar { border-color: #74464a; color: #e4b4b5; }
        .res-nota { color: #c8b9a8; font-size: .76rem; margin-top: 12px; line-height: 1.5; }
        .res-acciones .res-nota { margin: 0; }
        @media (max-width: 560px) {
          .res-card { padding: 15px; }
          .res-datos { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        .notif-overlay { position: fixed; inset: 0; z-index: 150; background: rgba(0,0,0,0.4); backdrop-filter: blur(2px); animation: fadeIn 0.2s; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .notif-panel { position: fixed; top: 0; right: 0; bottom: 0; width: min(100vw, 390px); background: #0f0f12; border-left: 1px solid rgba(212,175,106,0.15); z-index: 160; display: flex; flex-direction: column; animation: slideLeft 0.3s cubic-bezier(0.16,1,0.3,1); }
        @keyframes slideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }
        .notif-panel-header { padding: 20px 20px 16px; border-bottom: 1px solid rgba(212,175,106,0.08); display: flex; align-items: center; justify-content: space-between; }
        .notif-panel-titulo { font-family: 'Cormorant Garamond', serif; font-size: 1.3rem; color: #d4af6a; font-weight: 300; }
        .notif-panel-body { flex: 1; overflow-y: auto; padding: 12px; }
        .perfil-card { background: #13131a; border: 1px solid rgba(212,175,106,0.1); border-radius: 16px; padding: 32px; max-width: 500px; margin: 0 auto; }
        .perfil-avatar { width: 72px; height: 72px; border-radius: 50%; background: linear-gradient(135deg, #1a1a2e, #2a2a4e); border: 2px solid rgba(212,175,106,0.4); display: flex; align-items: center; justify-content: center; font-size: 1.8rem; font-weight: 600; color: #d4af6a; margin: 0 auto 20px; }
        .perfil-nombre { font-family: 'Cormorant Garamond', serif; font-size: 1.6rem; color: #f0ece4; text-align: center; margin-bottom: 4px; }
        .perfil-rol { font-size: 0.7rem; color: #d4af6a; text-align: center; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 24px; }
        .perfil-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
        .perfil-field label { font-size: 0.6rem; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: rgba(240,236,228,0.3); display: block; margin-bottom: 4px; }
        .perfil-field span { font-size: 0.82rem; color: #f0ece4; }
        .perfil-field.full { grid-column: 1 / -1; }
        .btn-logout-cli { width: 100%; margin-top: 20px; padding: 12px; border-radius: 8px; background: rgba(220,60,60,0.08); border: 1px solid rgba(220,60,60,0.2); font-family: 'Montserrat', sans-serif; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: rgba(240,100,100,0.8); cursor: pointer; transition: all 0.2s; }
        .btn-logout-cli:hover { background: rgba(220,60,60,0.15); }
        .skeleton { background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 75%); background-size: 200% 100%; animation: shimmer 1.5s infinite; border-radius: 8px; }
        @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
        .empty-state { padding: 48px; text-align: center; color: rgba(240,236,228,0.25); font-size: 0.85rem; background: #13131a; border: 1px solid rgba(212,175,106,0.08); border-radius: 12px; }
        /* Modales cancelación */
        @keyframes mFadeIn  { from{opacity:0} to{opacity:1} }
        @keyframes mSlideUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        .m-overlay { position:fixed; inset:0; background:rgba(0,0,0,0.8); backdrop-filter:blur(8px); z-index:400; display:flex; align-items:center; justify-content:center; padding:20px; animation:mFadeIn 0.2s ease; }
        .m-box { background:#13131a; border:1px solid rgba(212,175,106,0.2); border-radius:16px; padding:28px 26px; max-width:420px; width:100%; animation:mSlideUp 0.28s cubic-bezier(0.16,1,0.3,1); }
        .m-title { font-family:'Cormorant Garamond',serif; font-size:1.5rem; font-weight:300; color:#f0ece4; margin-bottom:5px; }
        .m-sub { font-size:0.7rem; color:rgba(240,236,228,0.3); margin-bottom:20px; line-height:1.5; }
        .m-label { font-size:0.6rem; font-weight:600; letter-spacing:0.14em; text-transform:uppercase; color:rgba(240,236,228,0.35); display:block; margin-bottom:7px; }
        .m-textarea { width:100%; background:rgba(255,255,255,0.04); border:1px solid rgba(212,175,106,0.2); border-radius:8px; padding:11px 14px; font-family:'Montserrat',sans-serif; font-size:0.8rem; color:#f0ece4; outline:none; resize:vertical; min-height:90px; transition:border-color 0.2s; }
        .m-textarea:focus { border-color:rgba(212,175,106,0.45); }
        .m-file-btn { display:flex; align-items:center; gap:10px; padding:10px 14px; background:rgba(255,255,255,0.03); border:1px dashed rgba(212,175,106,0.25); border-radius:8px; cursor:pointer; transition:all 0.2s; margin-top:12px; }
        .m-file-btn:hover { border-color:rgba(212,175,106,0.5); background:rgba(212,175,106,0.05); }
        .m-file-ico { font-size:1.1rem; }
        .m-file-text { font-size:0.72rem; color:rgba(240,236,228,0.45); }
        .m-file-sel { font-size:0.68rem; color:#52c97a; margin-top:6px; }
        .m-warn { background:rgba(212,175,106,0.06); border:1px solid rgba(212,175,106,0.2); border-radius:8px; padding:12px 14px; font-size:0.7rem; color:rgba(212,175,106,0.7); line-height:1.6; margin-bottom:16px; }
        .m-err { background:rgba(224,82,82,0.08); border:1px solid rgba(224,82,82,0.2); border-radius:6px; padding:10px 12px; font-size:0.72rem; color:#e05252; margin-top:10px; }
        .m-ok { text-align:center; padding:16px 0; }
        .m-ok-title { font-family:'Cormorant Garamond',serif; font-size:1.35rem; color:#f0ece4; margin-bottom:6px; }
        .m-ok-text { font-size:0.72rem; color:rgba(240,236,228,0.4); margin-bottom:20px; line-height:1.6; }
        .m-btns { display:flex; gap:10px; margin-top:20px; }
        .m-btn-danger { flex:1; padding:13px; background:rgba(220,60,60,0.1); border:1px solid rgba(220,60,60,0.3); border-radius:8px; font-family:'Montserrat',sans-serif; font-size:0.7rem; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; color:#e05252; cursor:pointer; transition:all 0.2s; }
        .m-btn-danger:hover:not(:disabled) { background:rgba(220,60,60,0.18); }
        .m-btn-danger:disabled { opacity:0.5; cursor:not-allowed; }
        .m-btn-gold { flex:1; padding:13px; background:linear-gradient(135deg,#c9a84c,#d4af6a); border:none; border-radius:8px; font-family:'Montserrat',sans-serif; font-size:0.7rem; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; color:#0a0a0a; cursor:pointer; transition:opacity 0.2s; }
        .m-btn-gold:hover:not(:disabled) { opacity:0.88; }
        .m-btn-gold:disabled { opacity:0.5; cursor:not-allowed; }
        .m-btn-cancel { flex:1; padding:13px; background:#38282b; border:1px solid #a87578; border-radius:6px; font-family:'Montserrat',sans-serif; font-size:0.76rem; font-weight:600; color:#fae1df; cursor:pointer; transition:all 0.2s; }
        .m-btn-cancel:hover { background:#503439; }
        .m-btn-cancel:focus-visible { outline:2px solid #efd09b; outline-offset:3px; }
        .btn-cancelar-res { font-size:0.58rem; padding:4px 9px; background:rgba(220,60,60,0.08); border:1px solid rgba(220,60,60,0.2); border-radius:6px; color:rgba(224,90,90,0.8); font-family:'Montserrat',sans-serif; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; cursor:pointer; transition:all 0.2s; }
        .btn-cancelar-res:hover { background:rgba(220,60,60,0.15); }
        .cli-footer { border-top: 1px solid rgba(212,175,106,0.08); padding: 28px; text-align: center; }
        .cli-footer-logo { font-family: 'Cormorant Garamond', serif; font-size: 1.2rem; color: #d4af6a; letter-spacing: 0.15em; margin-bottom: 8px; }
        .cli-footer-text { font-size: 0.68rem; color: rgba(240,236,228,0.2); letter-spacing: 0.06em; }
      `}</style>

      <div className="cli-root">
        {/* NAV */}
        <nav className="cli-nav" aria-label="Secciones del cliente">
          <div className="cli-nav-logo" onClick={() => setSeccion('inicio')}>
            Grand Hôtel
          </div>
          <div className="cli-nav-links">
            {[
              { key: 'inicio',         label: 'Inicio'         },
              { key: 'habitaciones',   label: 'Habitaciones'   },
              { key: 'favoritos',      label: `Favoritos${favoritosIds.size > 0 ? ` (${favoritosIds.size})` : ''}` },
              { key: 'reservas',       label: 'Mis reservas'   },
              { key: 'notificaciones', label: 'Notificaciones' },
              { key: 'perfil',         label: 'Perfil'         },
            ].map((item) => (
              <button key={item.key}
                className={`cli-nav-link ${seccion === item.key ? 'activo' : ''}`}
                aria-current={seccion === item.key ? 'page' : undefined}
                onClick={() => setSeccion(item.key as typeof seccion)}>
                {item.label}
              </button>
            ))}
          </div>
          <div className="cli-nav-right">
            <TemaHotel />
            <button type="button" className="notif-btn" onClick={() => setNotifAbiertas(true)}>
              Avisos
              {noLeidas > 0 && <span className="notif-badge">{noLeidas}</span>}
            </button>
            <div onClick={() => setSeccion('perfil')} style={{
              position: 'relative', width: 34, height: 34, cursor: 'pointer', flexShrink: 0,
            }}>
              <div className="cli-avatar" style={{
                overflow: 'hidden', padding: perfil?.foto_url ? 0 : undefined,
                border: `1.5px solid ${
                  perfil?.nivel_fidelidad === 'Diamante' ? '#f8e4ff'
                  : perfil?.nivel_fidelidad === 'Platino' ? '#b9f2ff'
                  : perfil?.nivel_fidelidad === 'Oro' ? '#d4af6a'
                  : perfil?.nivel_fidelidad === 'Plata' ? '#a8a9ad'
                  : perfil?.nivel_fidelidad === 'Bronce' ? '#cd7f32'
                  : 'rgba(212,175,106,0.4)'
                }`,
              }}>
                {(fotoGuardadaPendiente ?? perfil?.foto_url) ? (
                  <img src={fotoGuardadaPendiente ?? perfil?.foto_url ?? ''} alt="avatar"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%', display: 'block' }} />
                ) : (
                  perfil?.nombre_completo?.charAt(0).toUpperCase() ?? 'C'
                )}
              </div>
            </div>
          </div>
        </nav>

        {/* INICIO */}
        {seccion === 'inicio' && (
          <>
            <div className="hero">
              <div className="hero-bg" />
              <div className="hero-content">
                <div className="hero-eyebrow">
                  Bienvenido, {perfil?.nombre_completo?.split(' ')[0] ?? 'huésped'}
                </div>
                <h1 className="hero-title">
                  Tu próxima estadía<br /><em>perfecta</em> te espera
                </h1>
                <p className="hero-sub">
                  Descubre nuestras habitaciones, realiza reservas y gestiona tu estadía de forma rápida y sencilla.
                </p>
                <div className="buscador">
                  <div className="buscador-field">
                    <CalendarioCliente etiqueta="Fecha de entrada" valor={fechaEntrada} cambiar={setFechaEntrada} min={hoyHotel} />
                  </div>
                  <div className="buscador-field">
                    <CalendarioCliente etiqueta="Fecha de salida" valor={fechaSalida} cambiar={setFechaSalida} min={fechaEntrada || hoyHotel} />
                  </div>
                  <div className="buscador-field" style={{ maxWidth: 80 }}>
                    <label>Adultos</label>
                    <input type="number" className="buscador-input-num"
                      value={adultos} min={1} max={10}
                      onChange={(e) => setAdultos(Number(e.target.value))} />
                  </div>
                  <div className="buscador-field" style={{ maxWidth: 80 }}>
                    <label>Niños</label>
                    <input type="number" className="buscador-input-num"
                      value={ninos} min={0} max={10}
                      onChange={(e) => setNinos(Number(e.target.value))} />
                  </div>
                  <button className="btn-buscar"
                    disabled={fechaEntrada < hoyHotel || !nochesEntreFechas(fechaEntrada, fechaSalida)}
                    onClick={buscarHabitaciones}>
                    Buscar disponibilidad
                  </button>
                </div>
              </div>
            </div>

            <div className="cli-main">
              <section className="portal-membresia" aria-label="Grand Rewards">
                <LoyaltyBadge nivel={perfil?.nivel_fidelidad ?? null} reservas={perfil?.total_reservas_completadas ?? 0}
                  puntos={perfil?.puntos_fidelidad ?? 0} />
                <button type="button" className="portal-enlace" onClick={() => setSeccion('perfil')}>Ver mi perfil</button>
              </section>

              {/* Próxima reserva */}
              {!cargandoReservas && proximaReserva && (
                <div className="proxima-reserva">
                  <div className="proxima-left">
                    <div>
                      <div className="proxima-eyebrow">Tu próxima reserva</div>
                      <div className="proxima-titulo">
                        Hab. {proximaReserva.habitacion_numero} — {proximaReserva.tipo_habitacion}
                      </div>
                      <div className="proxima-detalle">
                        {proximaReserva.codigo_reserva} · {proximaReserva.fecha_entrada} → {proximaReserva.fecha_salida}
                      </div>
                    </div>
                  </div>
                  <div className="proxima-right">
                    <div className="proxima-stat">
                      <div className="proxima-stat-val">{proximaReserva.noches || nochesEntreFechas(proximaReserva.fecha_entrada, proximaReserva.fecha_salida) || "—"}</div>
                      <div className="proxima-stat-label">Noches</div>
                    </div>
                    <div className="proxima-stat">
                      <div className="proxima-stat-val" style={{ fontSize: '1.1rem' }}>
                        Bs. {proximaReserva.total_estimado}
                      </div>
                      <div className="proxima-stat-label">Total</div>
                    </div>
                    <button className="btn-buscar" onClick={() => setSeccion('reservas')}>
                      Ver detalles
                    </button>
                  </div>
                </div>
              )}

              {/* Acciones rápidas */}
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 28 }}>
                {[
                  { label: 'Reservar ahora', action: () => setSeccion('habitaciones') },
                  { label: 'Mis reservas',   action: () => setSeccion('reservas') },
                  { label: 'Notificaciones', action: () => setSeccion('notificaciones') },
                  { label: 'Mi perfil',      action: () => setSeccion('perfil') },
                ].map(a => (
                  <button key={a.label} type="button" className="portal-acceso" onClick={a.action}>
                    {a.label}
                  </button>
                ))}
              </div>

              {/* Banner califica tu estadía */}
              {(() => {
                const pendientes = reservas.filter(r => r.estado === 'finalizada' && !reservasConResena.has(r.reserva_id))
                if (pendientes.length === 0) return null
                return (
                  <button type="button" className="portal-pendiente" onClick={() => setSeccion('reservas')}>
                    <strong>{pendientes.length === 1 ? 'Tienes 1 estadía pendiente de calificar' : `Tienes ${pendientes.length} estadías pendientes de calificar`}</strong>
                    <span>Ir a Mis reservas</span>
                  </button>
                )
              })()}

              {/* Habitaciones destacadas */}
              <div style={{ marginBottom: 48 }}>
                <div className="seccion-header">
                  <div>
                    <div className="seccion-eyebrow">Disponibles ahora</div>
                    <div className="seccion-titulo">Nuestras habitaciones</div>
                  </div>
                  <button className="btn-ver-todo" onClick={() => setSeccion('habitaciones')}>
                    Ver todas →
                  </button>
                </div>
                <div className="hab-grid">
                  {tiposDestacados.map((h) => (
                    <div key={h.nombre} className="hab-card">
                      <div className="hab-img-wrap">
                        <img src={getImagenHab(h.nombre)} alt={h.nombre} className="hab-img" />
                        <div className="hab-tipo-badge">{h.nombre}</div>
                      </div>
                      <div className="hab-body">
                        <div className="hab-nombre">{h.nombre}</div>
                        <div className="hab-desc">{h.descripcion || `Habitación tipo ${h.nombre}`}</div>
                        <div className="hab-footer">
                          <div>
                            <div className="hab-precio">Bs. {h.precio_base} <span>/ noche</span></div>
                            <div className="hab-cap">hasta {h.capacidad_adultos} personas</div>
                          </div>
                          <button className="btn-reservar" onClick={() => setSeccion('habitaciones')}>
                            Ver disponibilidad
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <section className="portal-bloque">
                <h2 className="seccion-titulo">Ofertas especiales</h2>
                <div className="portal-ofertas">
                  {[
                    { titulo: 'Escapada de fin de semana', desc: 'Dos noches y desayuno para dos personas.', detalle: '15% de descuento' },
                    { titulo: 'Noche de spa', desc: 'Habitación Deluxe y 60 minutos de masaje.' },
                    { titulo: 'Estancia familiar', desc: 'Habitación familiar. Niños menores de 10 años sin cargo.' },
                  ].map(oferta => (
                    <article className="portal-oferta" key={oferta.titulo}>
                      <h3>{oferta.titulo}</h3>
                      {oferta.detalle && <p className="portal-oferta-beneficio">{oferta.detalle}</p>}
                      <p>{oferta.desc}</p>
                      <button type="button" className="portal-acceso" onClick={() => setSeccion('habitaciones')}>Consultar disponibilidad</button>
                    </article>
                  ))}
                </div>
              </section>

              {/* Servicios del hotel */}
              <div style={{ marginBottom: 48 }}>
                <div className="seccion-header" style={{ marginBottom: 20 }}>
                  <div>
                    <div className="seccion-eyebrow">En el hotel</div>
                    <div className="seccion-titulo">Nuestros servicios</div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 14 }}>
                  {[
                    { nombre: 'Restaurante', desc: 'Gastronomía de autor' },
                    { nombre: 'Spa & Wellness', desc: 'Masajes y tratamientos' },
                    { nombre: 'Piscina', desc: 'Climatizada todo el año' },
                    { nombre: 'Gimnasio', desc: 'Equipamiento de primera' },
                    { nombre: 'Salón de eventos', desc: 'Hasta 200 personas' },
                    { nombre: 'Estacionamiento', desc: 'Gratuito para huéspedes' },
                    { nombre: 'WiFi Premium', desc: 'Alta velocidad en todo el hotel' },
                    { nombre: 'Concierge', desc: 'Atención 24/7' },
                  ].map(s => (
                    <div className="portal-servicio" key={s.nombre} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 12, padding: '16px 14px', textAlign: 'center', transition: 'border-color 0.2s' }}>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#f0ece4', fontFamily: 'Montserrat,sans-serif', marginBottom: 4 }}>{s.nombre}</div>
                      <div style={{ fontSize: '0.62rem', color: 'rgba(240,236,228,0.35)', fontFamily: 'Montserrat,sans-serif', lineHeight: 1.4 }}>{s.desc}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Galería del hotel */}
              <div style={{ marginBottom: 48 }}>
                <div className="seccion-header" style={{ marginBottom: 20 }}>
                  <div>
                    <div className="seccion-eyebrow">Nuestro hotel</div>
                    <div className="seccion-titulo">Momentos Grand Hôtel</div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 210px), 1fr))', gridAutoRows: '180px', gap: 10 }}>
                  {[
                    { src: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=800&q=80', span: 'row', label: 'Lobby principal' },
                    { src: 'https://images.unsplash.com/photo-1571896349842-33c89424de2d?w=600&q=80', span: '', label: 'Suite presidencial' },
                    { src: 'https://images.unsplash.com/photo-1540541338287-41700207dee6?w=600&q=80', span: '', label: 'Piscina' },
                    { src: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&q=80', span: '', label: 'Restaurante' },
                    { src: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=600&q=80', span: '', label: 'Spa' },
                  ].map((img, i) => (
                    <div key={i} style={{ position: 'relative', borderRadius: 12, overflow: 'hidden',  }}>
                      <img src={img.src} alt={img.label} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform 0.4s' }}
                        onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.04)')}
                        onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')} />
                      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(0,0,0,0.6))', padding: '10px 12px' }}>
                        <span style={{ fontSize: '0.62rem', color: 'rgba(240,236,228,0.7)', fontFamily: 'Montserrat,sans-serif' }}>{img.label}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <section className="portal-contacto">
                <div><h2>Contacto con recepción</h2><p>Consulta sobre tu reserva o los servicios del hotel.</p></div>
                <a className="portal-enlace" href={`https://wa.me/59170000000?text=${encodeURIComponent('Hola, quisiera información sobre el hotel.')}`} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
              </section>

              {/* Reseñas recientes */}
              {estadoResenasPublicas === 'cargando' && <p role="status">Cargando reseñas…</p>}
              {estadoResenasPublicas === 'error' && (
                <p role="alert">No se pudieron cargar las reseñas. <button type="button" onClick={() => { void cargarResenasPublicas() }}>Reintentar</button></p>
              )}
              {estadoResenasPublicas === 'lista' && resenasPublicas.length === 0 && <p role="status">Todavía no hay reseñas publicadas.</p>}
              {resenasPublicas.length > 0 && (
                <div className="portal-opiniones" style={{ marginBottom: 24 }}>
                  <div className="seccion-header" style={{ marginBottom: 20 }}>
                    <div>
                      <div className="seccion-eyebrow">Lo que dicen</div>
                      <div className="seccion-titulo">Opiniones de huéspedes</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="portal-opiniones-valor" style={{ fontSize: '1.6rem', fontWeight: 800, color: '#d4af6a', fontFamily: 'Montserrat,sans-serif', lineHeight: 1 }}>
                        {(resenasPublicas.reduce((s, r) => s + r.calificacion, 0) / resenasPublicas.length).toFixed(1)}
                      </div>
                      <div className="portal-opiniones-total" style={{ fontSize: '0.65rem', color: 'rgba(240,236,228,0.35)', fontFamily: 'Montserrat,sans-serif' }}>
                        {resenasPublicas.length} reseñas
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
                    {resenasPublicas.slice(0, 3).map((r, i) => (
                      <div className="portal-opinion" key={r.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                        {r.foto_url && (
                          <div style={{ height: 140, overflow: 'hidden', flexShrink: 0 }}>
                            <img src={r.foto_url} alt="Foto de estadía"
                              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform 0.35s' }}
                              onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.04)')}
                              onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')} />
                          </div>
                        )}
                        <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 7, flex: 1 }}>
                          <div style={{ color: '#d4af6a', fontSize: '0.85rem', letterSpacing: '2px' }}>{r.calificacion}/5</div>
                          {r.titulo && <div className="portal-opinion-titulo" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f0ece4', fontFamily: 'Montserrat,sans-serif' }}>"{r.titulo}"</div>}
                          <div className="portal-opinion-texto" style={{ fontSize: '0.72rem', color: 'rgba(240,236,228,0.5)', fontFamily: 'Montserrat,sans-serif', lineHeight: 1.6, flex: 1 }}>
                            {r.comentario ? (r.comentario.length > 140 ? r.comentario.slice(0, 140) + '…' : r.comentario) : 'Excelente experiencia.'}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
                            <div style={{ width: 26, height: 26, borderRadius: '50%', background: 'rgba(212,175,106,0.12)', border: '1px solid rgba(212,175,106,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.65rem', color: '#d4af6a', fontWeight: 700 }}>H{i + 1}</div>
                            <div>
                              <div style={{ fontSize: '0.65rem', fontWeight: 600, color: 'rgba(240,236,228,0.5)', fontFamily: 'Montserrat,sans-serif' }}>Huésped verificado</div>
                              <div style={{ fontSize: '0.58rem', color: 'rgba(240,236,228,0.25)', fontFamily: 'Montserrat,sans-serif' }}>{new Date(r.created_at).toLocaleDateString('es-BO', { month: 'long', year: 'numeric' })}</div>
                            </div>
                            <span style={{ marginLeft: 'auto', fontSize: '0.55rem', fontWeight: 700, letterSpacing: '0.08em', color: '#d4af6a', background: 'rgba(212,175,106,0.08)', border: '1px solid rgba(212,175,106,0.15)', borderRadius: 20, padding: '2px 6px' }}>Real</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ textAlign: 'center', marginTop: 16 }}>
                    <span style={{ fontSize: '0.68rem', color: 'rgba(240,236,228,0.3)', fontFamily: 'Montserrat,sans-serif' }}>
                      ¿Ya te hospedaste? Deja tu reseña en la sección{' '}
                      <span style={{ color: '#d4af6a', cursor: 'pointer' }} onClick={() => setSeccion('reservas')}>Mis reservas →</span>
                    </span>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* HABITACIONES */}
        {seccion === 'habitaciones' && (
          <div className="cli-main">
            <div className="seccion-header" style={{ marginBottom: 32 }}>
              <div>
                <div className="seccion-eyebrow">Catálogo</div>
                <div className="seccion-titulo">Habitaciones disponibles</div>
              </div>
            </div>

            <div className="portal-disponibilidad">
              <div style={{ fontSize: '0.65rem', fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.35)', marginBottom: 14 }}>
                Buscar disponibilidad
              </div>
              <div className="buscador" style={{ background: 'transparent', border: 'none', padding: 0 }}>
                <div className="buscador-field">
                  <CalendarioCliente etiqueta="Fecha de entrada" valor={fechaEntrada} cambiar={setFechaEntrada} min={hoyHotel} />
                </div>
                <div className="buscador-field">
                  <CalendarioCliente etiqueta="Fecha de salida" valor={fechaSalida} cambiar={setFechaSalida} min={fechaEntrada || hoyHotel} />
                </div>
                <div className="buscador-field" style={{ maxWidth: 80 }}>
                  <label>Adultos</label>
                  <input type="number" className="buscador-input-num"
                    value={adultos} min={1} onChange={(e) => setAdultos(Number(e.target.value))} />
                </div>
                <div className="buscador-field" style={{ maxWidth: 80 }}>
                  <label>Niños</label>
                  <input type="number" className="buscador-input-num"
                    value={ninos} min={0} onChange={(e) => setNinos(Number(e.target.value))} />
                </div>
                <button className="btn-buscar"
                  disabled={fechaEntrada < hoyHotel || !nochesEntreFechas(fechaEntrada, fechaSalida) || cargandoHabs}
                  onClick={buscarHabitaciones}>
                  {cargandoHabs ? 'Buscando...' : 'Verificar disponibilidad'}
                </button>
              </div>
            </div>

            {cargandoHabs ? (
              <div className="hab-grid">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: 320 }} />
                ))}
              </div>
            ) : habitaciones.length === 0 ? (
              <div className="empty-state">
                {fechaEntrada && fechaSalida
                  ? 'No hay habitaciones disponibles para las fechas seleccionadas'
                  : 'Selecciona fechas para ver habitaciones disponibles'}
              </div>
            ) : (
              <div className="hab-grid">
                {habitaciones.map((h) => (
                  <div key={h.id} className="hab-card">
                    <div className="hab-img-wrap" style={{ position: 'relative' }}>
                      <img src={getImagenHabReal(h.id, h.nombre_tipo)} alt={h.nombre_tipo} className="hab-img" />
                      <div className="hab-tipo-badge">{h.nombre_tipo}</div>
                      <button
                        onClick={e => { e.stopPropagation(); handleToggleFavorito(h.id) }}
                        disabled={toggling === h.id}
                        className="portal-favorito"
                        aria-pressed={favoritosIds.has(h.id)}>
                        {favoritosIds.has(h.id) ? 'Guardada' : 'Guardar'}
                      </button>
                    </div>
                    <div className="hab-body">
                      <div className="hab-nombre">Habitación {h.numero}</div>
                      <div className="hab-desc">
                        {h.descripcion || `${h.nombre_tipo} · ${h.numero_camas} cama(s) ${h.tipo_cama}`}
                      </div>
                      <div className="hab-footer">
                        <div>
                          <div className="hab-precio">
                            Bs. {h.precio ?? h.precio_base} <span>/ noche</span>
                          </div>
                          <div className="hab-cap">hasta {h.capacidad_adultos} adultos</div>
                        </div>
                        <button className="btn-reservar" onClick={() => handleReservar(h)}>Reservar</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* FAVORITOS */}
        {seccion === 'favoritos' && (
          <div className="cli-main">
            <div className="seccion-header" style={{ marginBottom: 32 }}>
              <div>
                <div className="seccion-eyebrow">Guardadas</div>
                <div className="seccion-titulo">Mis habitaciones favoritas</div>
              </div>
              {favoritos.length > 0 && (
                <div style={{ fontSize: '0.68rem', color: 'rgba(240,236,228,0.3)', fontFamily: 'Montserrat,sans-serif' }}>
                  {favoritos.length} habitación{favoritos.length !== 1 ? 'es' : ''} guardada{favoritos.length !== 1 ? 's' : ''}
                </div>
              )}
            </div>

            {favoritos.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '64px 24px' }}>

                <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.4rem', color: 'rgba(240,236,228,0.5)', marginBottom: 8 }}>
                  Aún no tienes favoritos
                </div>
                <div style={{ fontSize: '0.75rem', color: 'rgba(240,236,228,0.3)', fontFamily: 'Montserrat,sans-serif', marginBottom: 24 }}>
                  Explora nuestras habitaciones y guarda las que más te gusten con el botón Guardar
                </div>
                <button className="btn-reservar" onClick={() => setSeccion('habitaciones')}>
                  Ver habitaciones →
                </button>
              </div>
            ) : (
              <div className="hab-grid">
                {favoritos.map(f => (
                  <div key={f.habitacion_id} className="hab-card">
                    <div className="hab-img-wrap" style={{ position: 'relative' }}>
                      <img src={getImagenHabReal(f.habitacion_id, f.tipo_habitacion)} alt={f.tipo_habitacion} className="hab-img" />
                      <div className="hab-tipo-badge">{f.tipo_habitacion}</div>
                      <button
                        onClick={() => handleToggleFavorito(f.habitacion_id)}
                        disabled={toggling === f.habitacion_id}
                        className="portal-favorito"
                        aria-label={`Quitar ${f.tipo_habitacion} de favoritos`}>
                        Quitar
                      </button>
                    </div>
                    <div className="hab-body">
                      <div className="hab-nombre">Habitación {f.numero}</div>
                      <div className="hab-desc">{f.descripcion || `${f.tipo_habitacion} para ${f.capacidad_adultos} adultos`}</div>
                      <div className="hab-footer">
                        <div>
                          <div className="hab-precio">Bs. {f.precio_base} <span>/ noche</span></div>
                          <div className="hab-cap">hasta {f.capacidad_adultos} adultos</div>
                        </div>
                        <button className="btn-reservar" onClick={() => {
                          navigate('/cliente/reservar', {
                            state: { habitacionId: f.habitacion_id, precio: f.precio_base, nombreHab: `${f.tipo_habitacion} — Hab. ${f.numero}` }
                          })
                        }}>
                          Reservar →
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {seccion === 'reservas' && (
          <div className="cli-main reservas-cliente">
            <header className="reservas-cabecera">
              <h1>Mis reservas</h1>
              <p>Consulta tus estancias y gestiona las reservas vigentes.</p>
            </header>
            {cargandoReservas ? (
              <div className="reservas-lista" role="status">Cargando reservas…</div>
            ) : errorReservas ? (
              <div className="empty-state" role="alert">
                <p>No se pudieron cargar tus reservas.</p>
                <button type="button" className="btn-reservar" onClick={cargarDatos}>Reintentar</button>
              </div>
            ) : reservas.length === 0 ? (
              <div className="empty-state">Aún no tienes reservas registradas.</div>
            ) : (
              gruposReservas.map(({ titulo, items }) => items.length > 0 && (
                <section className="reservas-grupo" key={titulo} aria-label={titulo}>
                  <h2>{titulo}</h2>
                  <div className="reservas-lista">
                    {items.map(({ reserva: r, estado }) => {
                      const etiqueta = estadoReservaConfig[estado.estadoVisible]
                      const noches = r.noches > 0 ? r.noches : nochesEntreFechas(r.fecha_entrada, r.fecha_salida)
                      const habitacion = [
                        r.habitacion_numero && r.habitacion_numero !== '—' ? `Habitación ${r.habitacion_numero}` : null,
                        r.tipo_habitacion && r.tipo_habitacion !== '—' ? r.tipo_habitacion : null,
                      ].filter(Boolean).join(' · ')
                      return (
                        <article key={r.reserva_id} className="res-card" aria-label={r.codigo_reserva}>
                          <div className="res-encabezado">
                            <div>
                              <h3>{r.codigo_reserva}</h3>
                              <p>{habitacion || 'Habitación sin asignar'}</p>
                            </div>
                            <span className="res-estado" style={{ color: etiqueta?.text, background: etiqueta?.bg }}>
                              {etiqueta?.label ?? 'Estado no disponible'}
                            </span>
                          </div>
                          <dl className="res-datos">
                            <div><dt>Entrada</dt><dd>{formatearFechaEstadia(r.fecha_entrada)}</dd></div>
                            <div><dt>Salida</dt><dd>{formatearFechaEstadia(r.fecha_salida)}</dd></div>
                            {noches !== null && <div><dt>Estancia</dt><dd>{noches} {noches === 1 ? 'noche' : 'noches'}</dd></div>}
                            {r.total_estimado != null && <div><dt>Total</dt><dd>Bs. {totalEstadia.format(r.total_estimado)}</dd></div>}
                          </dl>
                          {estado.estadoVisible === 'no_show' && (
                            <p className="res-nota">La fecha de entrada pasó sin que se registrara el ingreso.</p>
                          )}
                          {(estado.vigente || ['finalizada', 'en_estadia'].includes(r.estado)) && (
                            <div className="res-acciones">
                              {estado.vigente && (
                                <button type="button" onClick={() => abrirModFechas(r)}>Modificar fechas</button>
                              )}
                              {estado.puedePreCheckin && (
                                <button type="button" onClick={() => {
                                  setModalPreCheckin(r.reserva_id); setPcExito(false); setPcError(''); setPcHora(''); setPcObs('')
                                }}>Pre check-in</button>
                              )}
                              {['finalizada', 'en_estadia'].includes(r.estado) && (
                                <button type="button" onClick={() => navigate(`/cliente/factura/${r.reserva_id}`)}>Ver factura</button>
                              )}
                              {r.estado === 'finalizada' && (reservasConResena.has(r.reserva_id)
                                ? <span className="res-nota">Reseña enviada</span>
                                : <button type="button" onClick={() => abrirModalResena(r.reserva_id, r.codigo_reserva)}>Calificar estadía</button>
                              )}
                              {estado.puedeCancelar && (
                                <button type="button" className="res-accion-cancelar" onClick={() => {
                                  setModalCancelar({ id: r.reserva_id, codigo: r.codigo_reserva }); setCancelMotivo(''); setCancelExito(false); setCancelError(null)
                                }}>Cancelar reserva</button>
                              )}
                              {estado.puedeSolicitarCancelacion && (
                                <button type="button" className="res-accion-cancelar" onClick={() => {
                                  setModalEmergencia({ id: r.reserva_id, codigo: r.codigo_reserva }); setEmerMotivo(''); setEmerFile(null); setEmerExito(false); setEmerError(null)
                                }}>Solicitar cancelación</button>
                              )}
                            </div>
                          )}
                        </article>
                      )
                    })}
                  </div>
                </section>
              ))
            )}
          </div>
        )}

        {seccion === 'notificaciones' && (
          <div className="cli-main reservas-cliente">
            <header className="reservas-cabecera avisos-cabecera">
              <h1>Notificaciones</h1>
              {!cargandoNotif && !errorCargaNotif && <span className="avisos-pendientes" aria-live="polite">{noLeidas} sin leer</span>}
            </header>
            <NotificacionesCliente {...datosNotificaciones} />
          </div>
        )}

        {/* PERFIL */}
        {seccion === 'perfil' && (
          <div className="cli-main">
            <div className="seccion-header" style={{ marginBottom: 28 }}>
              <div>
                <div className="seccion-eyebrow">Mi cuenta</div>
                <div className="seccion-titulo">Perfil</div>
              </div>
            </div>
            <div className="perfil-card">
              {/* Avatar / foto */}
              <div style={{ position: 'relative', width: 80, height: 80, margin: '0 auto 20px' }}>
                {(fotoGuardadaPendiente ?? perfil?.foto_url) ? (
                  <img src={fotoGuardadaPendiente ?? perfil?.foto_url ?? ''} alt="avatar"
                    style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '2px solid rgba(212,175,106,0.4)' }} />
                ) : (
                  <div className="perfil-avatar" style={{ width: 80, height: 80, margin: 0, fontSize: '2rem' }}>
                    {perfil?.nombre_completo?.charAt(0).toUpperCase() ?? 'C'}
                  </div>
                )}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={fotoSubiendo || Boolean(fotoGuardadaPendiente) || !perfil?.usuario_id}
                  style={{ position: 'absolute', bottom: 0, right: 0, width: 26, height: 26, borderRadius: '50%', background: '#d4af6a', border: 'none', cursor: 'pointer', fontSize: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0a0a0a' }}
                  title="Cambiar foto">
                  {fotoSubiendo ? '…' : 'Editar'}
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFotoChange} />
              </div>

              {/* Error foto */}
              {fotoError && (
                <div style={{ background: 'rgba(220,60,60,0.08)', border: '1px solid rgba(220,60,60,0.2)', borderRadius: 6, padding: '8px 12px', fontSize: '0.72rem', color: '#f08080', marginBottom: 14, textAlign: 'center' }}>
                  {fotoError}
                </div>
              )}
              {fotoGuardadaPendiente && (
                <button type="button" onClick={() => void reintentarLecturaFoto()} disabled={fotoSubiendo}
                  style={{ width: '100%', marginBottom: 14 }}>
                  {fotoSubiendo ? 'Actualizando perfil…' : 'Reintentar solo la lectura del perfil'}
                </button>
              )}

              {!editandoPerfil ? (
                <>
                  <div className="perfil-nombre">{perfil?.nombre_completo ?? 'Cliente'}</div>
                  <div className="perfil-rol">{perfil?.rol ?? 'Cliente'}</div>

                  {/* Loyalty card */}
                  <div style={{ marginBottom: 20 }}>
                    <LoyaltyBadge
                      nivel={(perfil?.nivel_fidelidad ?? 'Visitante') as NivelFidelidad}
                      reservas={perfil?.total_reservas_completadas ?? 0}
                      puntos={perfil?.puntos_fidelidad ?? 0}
                      gastado={perfil?.total_gastado ?? 0}
                      variant="card"
                    />
                  </div>
                  <div className="perfil-grid">
                    <div className="perfil-field full">
                      <label>Correo electrónico</label>
                      <span>{perfil?.correo ?? '—'}</span>
                    </div>
                    <div className="perfil-field">
                      <label>Teléfono</label>
                      <span>{perfil?.telefono ?? '—'}</span>
                    </div>
                    <div className="perfil-field">
                      <label>Fecha de nacimiento</label>
                      <span>{perfil?.fecha_nacimiento ?? '—'}</span>
                    </div>
                    <div className="perfil-field">
                      <label>Tipo de documento</label>
                      <span>{perfil?.tipo_documento ?? '—'}</span>
                    </div>
                    <div className="perfil-field">
                      <label>Nº documento</label>
                      <span>{perfil?.numero_documento ?? '—'}</span>
                    </div>
                    <div className="perfil-field">
                      <label>Nacionalidad</label>
                      <span>{perfil?.nacionalidad ?? '—'}</span>
                    </div>
                    <div className="perfil-field full">
                      <label>Dirección</label>
                      <span>{perfil?.direccion ?? '—'}</span>
                    </div>
                    <div className="perfil-field">
                      <label>Ciudad</label>
                      <span>{perfil?.ciudad ?? '—'}</span>
                    </div>
                    <div className="perfil-field">
                      <label>País</label>
                      <span>{perfil?.pais ?? '—'}</span>
                    </div>
                  </div>
                  <button
                    onClick={handleAbrirEditar}
                    style={{ width: '100%', marginTop: 16, padding: '11px', borderRadius: 8, background: 'rgba(212,175,106,0.1)', border: '1px solid rgba(212,175,106,0.25)', fontFamily: 'Montserrat,sans-serif', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#d4af6a', cursor: 'pointer', transition: 'all 0.2s' }}>
                    Editar perfil
                  </button>
                  <button
                    onClick={() => { setModalCambioPass(true); setCpNueva(''); setCpConfirmar(''); setCpError(null); setCpExito(false) }}
                    style={{ width: '100%', marginTop: 8, padding: '11px', borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', fontFamily: 'Montserrat,sans-serif', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.4)', cursor: 'pointer', transition: 'all 0.2s' }}>
                    Cambiar contraseña
                  </button>
                </>
              ) : (
                <>
                  <div className="perfil-nombre" style={{ marginBottom: 20 }}>{perfil?.nombre_completo}</div>
                  {errorPerfil && (
                    <div role="status" style={{ background: perfilGuardadoPendiente ? 'rgba(212,175,106,0.1)' : 'rgba(220,60,60,0.08)', border: `1px solid ${perfilGuardadoPendiente ? 'rgba(212,175,106,0.3)' : 'rgba(220,60,60,0.2)'}`, borderRadius: 6, padding: '10px 14px', fontSize: '0.75rem', color: perfilGuardadoPendiente ? '#d4af6a' : '#f08080', marginBottom: 14 }}>
                      {errorPerfil}
                    </div>
                  )}

                  {/* Sección: Datos personales */}
                  <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#d4af6a', marginBottom: 10 }}>Datos personales</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>Nombre completo</label>
                      <input type="text" value={perfilForm.nombre}
                        onChange={(e) => setPerfilForm(p => ({ ...p, nombre: e.target.value }))}
                        style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: '#f0ece4', outline: 'none' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>Teléfono</label>
                      <input type="tel" value={perfilForm.telefono}
                        onChange={(e) => setPerfilForm(p => ({ ...p, telefono: e.target.value }))}
                        placeholder="Ej. +591 70000000"
                        style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: '#f0ece4', outline: 'none' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>Fecha de nacimiento</label>
                      <input type="date" className="portal-fecha-nativa" value={perfilForm.fechaNacimiento}
                        onChange={(e) => setPerfilForm(p => ({ ...p, fechaNacimiento: e.target.value }))}
                        style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: perfilForm.fechaNacimiento ? '#f0ece4' : 'rgba(240,236,228,0.3)', outline: 'none', colorScheme: 'dark' }} />
                    </div>
                  </div>

                  {/* Sección: Documento de identidad */}
                  <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#d4af6a', marginBottom: 10 }}>Documento de identidad</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>Tipo de documento</label>
                      <select value={perfilForm.tipoDocumento}
                        onChange={(e) => setPerfilForm(p => ({ ...p, tipoDocumento: e.target.value }))}
                        style={{ width: '100%', background: '#1a1a22', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: perfilForm.tipoDocumento ? '#f0ece4' : 'rgba(240,236,228,0.3)', outline: 'none', cursor: 'pointer' }}>
                        <option value="">Selecciona tipo</option>
                        <option value="CI">Cédula de Identidad (CI)</option>
                        <option value="Pasaporte">Pasaporte</option>
                        <option value="Carnet de Extranjería">Carnet de Extranjería</option>
                        <option value="DNI">DNI</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>Número de documento</label>
                      <input type="text" value={perfilForm.numeroDocumento}
                        onChange={(e) => setPerfilForm(p => ({ ...p, numeroDocumento: e.target.value }))}
                        placeholder="Ej. 12345678"
                        style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: '#f0ece4', outline: 'none' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>Nacionalidad</label>
                      <input type="text" value={perfilForm.nacionalidad}
                        onChange={(e) => setPerfilForm(p => ({ ...p, nacionalidad: e.target.value }))}
                        placeholder="Ej. Boliviana"
                        style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: '#f0ece4', outline: 'none' }} />
                    </div>
                  </div>

                  {/* Sección: Ubicación */}
                  <div style={{ fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#d4af6a', marginBottom: 10 }}>Ubicación</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>Dirección</label>
                      <input type="text" value={perfilForm.direccion}
                        onChange={(e) => setPerfilForm(p => ({ ...p, direccion: e.target.value }))}
                        placeholder="Ej. Av. Venezuela 123"
                        style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: '#f0ece4', outline: 'none' }} />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>País</label>
                      <select value={perfilForm.pais}
                        onChange={(e) => setPerfilForm(p => ({ ...p, pais: e.target.value }))}
                        style={{ width: '100%', background: '#1a1a22', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: perfilForm.pais ? '#f0ece4' : 'rgba(240,236,228,0.3)', outline: 'none', cursor: 'pointer' }}>
                        <option value="">Selecciona tu país</option>
                        {PAISES.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>Ciudad</label>
                      <input type="text" value={perfilForm.ciudad}
                        onChange={(e) => setPerfilForm(p => ({ ...p, ciudad: e.target.value }))}
                        placeholder="Ej. Sucre"
                        style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: '#f0ece4', outline: 'none' }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                    <button
                      onClick={() => { if (!perfilGuardadoPendiente) setEditandoPerfil(false) }}
                      disabled={perfilGuardadoPendiente}
                      style={{ flex: 1, padding: '11px', borderRadius: 8, background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', fontFamily: 'Montserrat,sans-serif', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.1em', color: 'rgba(240,236,228,0.4)', cursor: 'pointer' }}>
                      Cancelar
                    </button>
                    <button
                      onClick={handleGuardarPerfil}
                      disabled={guardandoPerfil}
                      style={{ flex: 2, padding: '11px', borderRadius: 8, background: 'linear-gradient(135deg,#c9a84c,#d4af6a)', border: 'none', fontFamily: 'Montserrat,sans-serif', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#0a0a0a', cursor: 'pointer', opacity: guardandoPerfil ? 0.5 : 1 }}>
                      {guardandoPerfil ? (perfilGuardadoPendiente ? 'Actualizando perfil...' : 'Guardando...') : perfilGuardadoPendiente ? 'Reintentar actualización' : 'Guardar cambios'}
                    </button>
                  </div>
                </>
              )}

              {errorSesion && <p role="alert">No se pudo cerrar la sesión. Intenta de nuevo.</p>}
              <button className="btn-logout-cli" onClick={handleCerrarSesion} style={{ marginTop: 20 }}>
                Cerrar sesión
              </button>
            </div>
          </div>
        )}

        <footer className="cli-footer">
          <div className="cli-footer-logo">Grand Hôtel</div>
          <div className="cli-footer-text">
            © 2026 — Sistema integral de gestión de alojamiento hotelero
          </div>
        </footer>
      </div>

      {/* MODAL CAMBIO DE CONTRASEÑA */}
      {modalCambioPass && (
        <div className="modal-overlay" onClick={() => setModalCambioPass(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <h3 className="m-title">Cambiar contraseña</h3>
              <button className="modal-close" onClick={() => setModalCambioPass(false)}>Cerrar</button>
            </div>
            {cpExito ? (
              <div style={{ padding: '32px 24px', textAlign: 'center' }}>

                <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.3rem', color: '#f0ece4', marginBottom: 8 }}>Contraseña actualizada</div>
                <div style={{ fontSize: '0.75rem', color: 'rgba(240,236,228,0.45)', marginBottom: 24 }}>Tu contraseña fue cambiada exitosamente.</div>
                <button className="btn-reservar" onClick={() => setModalCambioPass(false)}>Cerrar</button>
              </div>
            ) : (
              <form onSubmit={handleCambiarPassword} style={{ padding: '0 24px 24px' }}>
                {cpError && (
                  <div style={{ background: 'rgba(220,60,60,0.08)', border: '1px solid rgba(220,60,60,0.2)', borderRadius: 6, padding: '10px 14px', fontSize: '0.75rem', color: '#f08080', marginBottom: 14 }}>
                    {cpError}
                  </div>
                )}
                <div style={{ marginBottom: 14 }}>
                  <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.35)', marginBottom: 8 }}>Nueva contraseña</label>
                  <input
                    type="password"
                    value={cpNueva}
                    onChange={e => setCpNueva(e.target.value)}
                    placeholder="Mínimo 8 caracteres"
                    minLength={8}
                    required
                    style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: '#f0ece4', outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.35)', marginBottom: 8 }}>Confirmar contraseña</label>
                  <input
                    type="password"
                    value={cpConfirmar}
                    onChange={e => setCpConfirmar(e.target.value)}
                    placeholder="Repite la contraseña"
                    required
                    style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.82rem', color: '#f0ece4', outline: 'none', boxSizing: 'border-box' }}
                  />
                  {cpConfirmar && cpNueva !== cpConfirmar && (
                    <div style={{ fontSize: '0.65rem', color: '#f08080', marginTop: 5 }}>Las contraseñas no coinciden</div>
                  )}
                  {cpConfirmar && cpNueva === cpConfirmar && cpNueva.length >= 8 && (
                    <div style={{ fontSize: '0.65rem', color: '#6ecf9a', marginTop: 5 }}>Las contraseñas coinciden</div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="m-btn-cancel" style={{ flex: 1 }} onClick={() => setModalCambioPass(false)}>Cancelar</button>
                  <button type="submit" className="btn-reservar" style={{ flex: 2 }} disabled={cpCargando}>
                    {cpCargando ? 'Actualizando...' : 'Actualizar contraseña'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {notifAbiertas && (
        <div>
          <div className="notif-overlay" onClick={() => setNotifAbiertas(false)} />
          <aside className="notif-panel" aria-label="Panel de notificaciones">
            <div className="notif-panel-header">
              <div className="notif-panel-titulo">Notificaciones</div>
              <button type="button" className="cliente-btn-secundario" onClick={() => setNotifAbiertas(false)}>Cerrar</button>
            </div>
            <div className="notif-panel-body">
              <NotificacionesCliente {...datosNotificaciones} />
            </div>
          </aside>
        </div>
      )}

      {/* MODAL PRE CHECK-IN */}
      {modalPreCheckin && (
        <div>
          <div className="notif-overlay" onClick={() => { setModalPreCheckin(null); setPcExito(false) }} />
          <div className="portal-precheckin" role="dialog" aria-modal="true" aria-label="Pre check-in" style={{ position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', background: '#13131a', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 16, padding: '32px', width: '90%', maxWidth: 440, zIndex: 200, fontFamily: 'Montserrat,sans-serif' }}>
            {pcExito ? (
              <div style={{ textAlign: 'center', padding: '16px 0' }}>

                <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.4rem', color: '#f0ece4', marginBottom: 8 }}>Pre check-in enviado</div>
                <div style={{ fontSize: '0.75rem', color: 'rgba(240,236,228,0.4)', marginBottom: 24 }}>
                  El hotel ha sido notificado de tu llegada estimada.
                </div>
                <button onClick={() => { setModalPreCheckin(null); setPcExito(false) }}
                  style={{ padding: '10px 28px', background: 'linear-gradient(135deg,#c9a84c,#d4af6a)', border: 'none', borderRadius: 8, fontFamily: 'Montserrat,sans-serif', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#0a0a0a', cursor: 'pointer' }}>
                  Cerrar
                </button>
              </div>
            ) : (
              <>
                <div style={{ fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#d4af6a', marginBottom: 6 }}>Estancia</div>
                <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.5rem', color: '#f0ece4', marginBottom: 20 }}>Pre check-in en línea</div>
                <div style={{ marginBottom: 14 }}>
                  <label htmlFor="hora-pre-checkin" className="portal-etiqueta">
                    Hora estimada de llegada (opcional)
                  </label>
                  <div className="portal-hora-compuesta">
                    <select id="hora-pre-checkin" className="portal-hora" value={pcHora.slice(0, 2)}
                      onChange={e => setPcHora(e.target.value ? `${e.target.value}:${pcHora.slice(3) || '00'}` : '')}>
                      <option value="">Hora</option>
                      {Array.from({ length: 24 }, (_, indice) => {
                        const hora = String(indice).padStart(2, '0')
                        return <option key={hora} value={hora}>{hora} h</option>
                      })}
                    </select>
                    <select aria-label="Minutos de llegada" className="portal-hora" value={pcHora.slice(3)}
                      disabled={!pcHora} onChange={e => setPcHora(`${pcHora.slice(0, 2)}:${e.target.value}`)}>
                      <option value="" disabled>Minutos</option>
                      {Array.from({ length: 60 }, (_, indice) => {
                        const minuto = String(indice).padStart(2, '0')
                        return <option key={minuto} value={minuto}>{minuto} min</option>
                      })}
                    </select>
                  </div>
                </div>
                <div style={{ marginBottom: 20 }}>
                  <label style={{ display: 'block', fontSize: '0.6rem', fontWeight: 600, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(240,236,228,0.3)', marginBottom: 6 }}>
                    Observaciones (opcional)
                  </label>
                  <textarea value={pcObs} onChange={e => setPcObs(e.target.value)} rows={3}
                    placeholder="Solicitudes especiales, alergias, etc."
                    style={{ width: '100%', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(212,175,106,0.2)', borderRadius: 6, padding: '10px 14px', fontFamily: 'Montserrat,sans-serif', fontSize: '0.78rem', color: '#f0ece4', outline: 'none', resize: 'vertical' }} />
                </div>
                {pcError && <p className="m-err" role="alert">{pcError}</p>}
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="button" className="m-btn-cancel" onClick={() => setModalPreCheckin(null)}>
                    Cancelar
                  </button>
                  <button onClick={handleEnviarPreCheckin} disabled={pcEnviando}
                    style={{ flex: 2, padding: '11px', borderRadius: 8, background: 'linear-gradient(135deg,#c9a84c,#d4af6a)', border: 'none', fontFamily: 'Montserrat,sans-serif', fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#0a0a0a', cursor: 'pointer', opacity: pcEnviando ? 0.5 : 1 }}>
                    {pcEnviando ? 'Enviando...' : 'Guardar hora de llegada'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {/* MODAL MODIFICAR FECHAS */}
      {modalModFechas && (
        <div className="m-overlay" onClick={() => !modEnviando && !modExito && setModalModFechas(null)}>
          <div className="m-box" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            {modExito && modConfirmado ? (
              <div style={{ textAlign: 'center', padding: '12px 0' }}>

                <div style={{ fontFamily: 'Cormorant Garamond,serif', fontSize: '1.2rem', color: '#d4af6a', marginBottom: 8 }}>
                  Fechas actualizadas
                </div>
                <div style={{ fontSize: '0.75rem', color: 'rgba(240,236,228,0.5)', fontFamily: 'Montserrat,sans-serif', marginBottom: 6 }}>
                  {modFechaEntrada} → {modFechaSalida}
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#f0ece4', fontFamily: 'Montserrat,sans-serif', marginBottom: 24 }}>
                  {modConfirmado.noches} noche{modConfirmado.noches !== 1 ? 's' : ''} · Bs. {modConfirmado.nuevo_total.toFixed(2)}
                </div>
                <button className="btn-reservar" onClick={() => setModalModFechas(null)}>Cerrar</button>
              </div>
            ) : (
              <>
                <h3 className="m-title">Modificar fechas</h3>
                <div style={{ fontSize: '0.7rem', color: 'rgba(240,236,228,0.35)', fontFamily: 'Montserrat,sans-serif', marginBottom: 20 }}>
                  Reserva #{modalModFechas.codigo} · {modalModFechas.tipo}
                </div>

                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: 10, padding: '12px 16px', marginBottom: 20 }}>
                  <div style={{ fontSize: '0.6rem', color: 'rgba(240,236,228,0.3)', fontFamily: 'Montserrat,sans-serif', marginBottom: 6 }}>Fechas actuales</div>
                  <div style={{ fontSize: '0.8rem', color: 'rgba(240,236,228,0.6)', fontFamily: 'Montserrat,sans-serif' }}>
                    {modalModFechas.fechaEntrada} → {modalModFechas.fechaSalida}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 20 }}>
                  <div>
                    <CalendarioCliente etiqueta="Nueva fecha de entrada" valor={modFechaEntrada} min={hoyHotel}
                      cambiar={fecha => { setModFechaEntrada(fecha); setModConfirmado(null); setModError(null) }} />
                  </div>
                  <div>
                    <CalendarioCliente etiqueta="Nueva fecha de salida" valor={modFechaSalida} min={modFechaEntrada || hoyHotel}
                      cambiar={fecha => { setModFechaSalida(fecha); setModConfirmado(null); setModError(null) }} />
                  </div>
                </div>

                {modFechaEntrada && modFechaSalida && modFechaSalida > modFechaEntrada && (
                  <div style={{ background: 'rgba(100,160,255,0.06)', border: '1px solid rgba(100,160,255,0.15)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: '0.72rem', color: '#7eb8ff', fontFamily: 'Montserrat,sans-serif' }}>
                    {Math.ceil((new Date(modFechaSalida).getTime() - new Date(modFechaEntrada).getTime()) / 86400000)} noche{Math.ceil((new Date(modFechaSalida).getTime() - new Date(modFechaEntrada).getTime()) / 86400000) !== 1 ? 's' : ''} seleccionadas
                  </div>
                )}

                {modError && <div className="m-err" style={{ marginBottom: 12 }}>{modError}</div>}

                <div style={{ fontSize: '0.65rem', color: 'rgba(240,236,228,0.25)', fontFamily: 'Montserrat,sans-serif', marginBottom: 16, lineHeight: 1.6 }}>
                  El total se recalculará según el precio por noche de la habitación. El cambio es inmediato si la habitación está disponible.
                </div>

                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button className="m-btn-cancel" onClick={() => setModalModFechas(null)} disabled={modEnviando}>
                    Cancelar
                  </button>
                  <button className="btn-reservar" onClick={handleConfirmarModFechas}
                    disabled={modEnviando || !modFechaEntrada || !modFechaSalida || modFechaSalida <= modFechaEntrada}
                    style={{ opacity: (!modFechaEntrada || !modFechaSalida || modFechaSalida <= modFechaEntrada) ? 0.5 : 1 }}>
                    {modEnviando ? 'Verificando...' : 'Confirmar cambio'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {modalResena && (
        <div className="m-overlay" onClick={() => !resenaEnviando && setModalResena(null)}>
          <section className="resena-dialogo" role="dialog" aria-modal="true" aria-labelledby="resena-encabezado"
            onClick={e => e.stopPropagation()}
            onKeyDown={evento => {
              if (evento.key === 'Escape' && !resenaEnviando) setModalResena(null)
            }}>
            <header className="resena-cabecera">
              <h2 id="resena-encabezado" tabIndex={-1} ref={resenaEncabezadoRef}>
                {resenaExito ? 'Reseña publicada' : 'Calificar estadía'}
              </h2>
              <p>Reserva {modalResena.codigo}</p>
            </header>

            {resenaExito ? (
              <footer className="resena-acciones">
                <button type="button" className="cliente-btn-principal" onClick={() => setModalResena(null)}>Cerrar</button>
              </footer>
            ) : (
              <>
                <EscalaResena titulo="Calificación general" valor={resenaCal} cambiar={setResenaCal} deshabilitada={resenaEnviando} />
                <p className="resena-ayuda">1 es deficiente y 5 es excelente. Los aspectos individuales son opcionales.</p>
                <div className="resena-aspectos">
                  <EscalaResena titulo="Limpieza" valor={resenaCalLimpieza} cambiar={setResenaCalLimpieza} opcional deshabilitada={resenaEnviando} />
                  <EscalaResena titulo="Atención" valor={resenaCalAtencion} cambiar={setResenaCalAtencion} opcional deshabilitada={resenaEnviando} />
                  <EscalaResena titulo="Ubicación" valor={resenaCalUbicacion} cambiar={setResenaCalUbicacion} opcional deshabilitada={resenaEnviando} />
                  <EscalaResena titulo="Relación calidad-precio" valor={resenaCalPrecio} cambiar={setResenaCalPrecio} opcional deshabilitada={resenaEnviando} />
                </div>

                <div className="resena-campo">
                  <label htmlFor="resena-titulo">Título (opcional)</label>
                  <input id="resena-titulo" value={resenaTitulo} onChange={e => setResenaTitulo(e.target.value)}
                    placeholder="Resume tu experiencia" maxLength={100} disabled={resenaEnviando} />
                </div>
                <div className="resena-campo">
                  <label htmlFor="resena-comentario">Comentario (opcional)</label>
                  <textarea id="resena-comentario" rows={3} value={resenaComentario} onChange={e => setResenaComentario(e.target.value)}
                    placeholder="Cuéntanos qué destacarías de tu estadía" maxLength={600} disabled={resenaEnviando} />
                  <span className="resena-contador">{resenaComentario.length}/600</span>
                </div>

                <div className="resena-adjunto">
                  <input type="file" accept="image/*" ref={resenaFotoRef} hidden
                    onChange={e => {
                      const foto = e.target.files?.[0]
                      if (!foto) return
                      setResenaFoto(foto)
                      setResenaFotoPreview(URL.createObjectURL(foto))
                    }} />
                  {resenaFotoPreview ? (
                    <>
                      <img src={resenaFotoPreview} alt="Vista previa de la foto adjunta" />
                      <span>{resenaFoto?.name}</span>
                      <button type="button" className="cliente-btn-secundario" disabled={resenaEnviando}
                        onClick={() => {
                          setResenaFoto(null)
                          setResenaFotoPreview(null)
                          if (resenaFotoRef.current) resenaFotoRef.current.value = ''
                        }}>Quitar foto</button>
                    </>
                  ) : (
                    <button type="button" className="cliente-btn-secundario" disabled={resenaEnviando}
                      onClick={() => resenaFotoRef.current?.click()}>Adjuntar foto (opcional)</button>
                  )}
                </div>

                {resenaError && <p className="m-err" role="alert">{resenaError}</p>}
                <footer className="resena-acciones">
                  <button type="button" className="cliente-btn-secundario" disabled={resenaEnviando}
                    onClick={() => setModalResena(null)}>Cancelar</button>
                  <button type="button" className="cliente-btn-principal" onClick={handleEnviarResena}
                    disabled={resenaEnviando || resenaCal === 0}>
                    {resenaEnviando ? 'Publicando…' : 'Publicar reseña'}
                  </button>
                </footer>
              </>
            )}
          </section>
        </div>
      )}

      {/* MODAL CANCELACIÓN NORMAL */}
      {modalCancelar && (
        <div className="m-overlay">
          <div className="m-box">
            {cancelExito ? (
              <div className="m-ok">
                <div className="m-ok-title">Reserva cancelada</div>
                <div className="m-ok-text">Tu reserva <strong style={{ color: '#d4af6a' }}>{modalCancelar.codigo}</strong> ha sido cancelada correctamente.</div>
                <button className="m-btn-cancel" style={{ width: '100%' }} onClick={() => setModalCancelar(null)}>Cerrar</button>
              </div>
            ) : (
              <>
                <div className="m-title">Cancelar reserva</div>
                <div className="m-sub">
                  Código: <strong style={{ color: '#d4af6a' }}>{modalCancelar.codigo}</strong><br />
                  La cancelación es definitiva. El hotel aplica su política de reembolso al anticipo.
                </div>
                <label className="m-label">Motivo de cancelación <span style={{ color: '#e05252' }}>*</span></label>
                <textarea className="m-textarea"
                  value={cancelMotivo}
                  onChange={e => setCancelMotivo(e.target.value)}
                  placeholder="Describe brevemente el motivo de tu cancelación..."
                />
                {cancelError && <div className="m-err">{cancelError}</div>}
                <div className="m-btns">
                  <button className="m-btn-cancel" onClick={() => setModalCancelar(null)}>Volver</button>
                  <button className="m-btn-danger"
                    disabled={cancelando || !cancelMotivo.trim()}
                    onClick={handleCancelarReserva}>
                    {cancelando ? 'Cancelando...' : 'Sí, cancelar reserva'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* MODAL CANCELACIÓN DE EMERGENCIA */}
      {modalEmergencia && (
        <div className="m-overlay">
          <div className="m-box">
            {emerExito ? (
              <div className="m-ok">
                <div className="m-ok-title">Solicitud enviada</div>
                <div className="m-ok-text">
                  Tu solicitud de cancelación por emergencia fue enviada al gerente. Te contactaremos a la brevedad para resolver tu caso.
                </div>
                <button className="m-btn-cancel" style={{ width: '100%' }} onClick={() => setModalEmergencia(null)}>Cerrar</button>
              </div>
            ) : (
              <>
                <div className="m-title">Solicitud de emergencia</div>
                <div className="m-warn">
                  Si faltan de 1 a 7 días para la entrada, el hotel revisa la solicitud de cancelación.
                  Puedes enviar una solicitud al gerente con un comprobante que justifique la emergencia.
                  La aprobación queda a criterio del hotel.
                </div>
                <label className="m-label">Reserva</label>
                <div style={{ fontSize: '0.8rem', color: '#d4af6a', marginBottom: 14, padding: '6px 10px', background: 'rgba(212,175,106,0.07)', borderRadius: 6, display: 'inline-block' }}>
                  {modalEmergencia.codigo}
                </div>
                <label className="m-label">Describe tu situación <span style={{ color: '#e05252' }}>*</span></label>
                <textarea className="m-textarea"
                  value={emerMotivo}
                  onChange={e => setEmerMotivo(e.target.value)}
                  placeholder="Explica detalladamente la emergencia o situación que motiva esta solicitud..."
                />
                <label className="m-label" style={{ marginTop: 14 }}>Comprobante (opcional pero recomendado)</label>
                <button type="button" className="m-file-btn" onClick={() => emerFileRef.current?.click()}>
                  <span className="m-file-text">Adjuntar documento o imagen (PDF, JPG, PNG)</span>
                </button>
                <input ref={emerFileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" style={{ display: 'none' }}
                  onChange={e => setEmerFile(e.target.files?.[0] ?? null)} />
                {emerFile && <div className="m-file-sel">{emerFile.name}</div>}
                {emerError && <div className="m-err">{emerError}</div>}
                <div className="m-btns">
                  <button className="m-btn-cancel" onClick={() => setModalEmergencia(null)}>Cancelar</button>
                  <button className="m-btn-gold"
                    disabled={emerEnviando || !emerMotivo.trim()}
                    onClick={handleEnviarEmergencia}>
                    {emerEnviando ? 'Enviando...' : 'Enviar solicitud'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export default InicioCliente
