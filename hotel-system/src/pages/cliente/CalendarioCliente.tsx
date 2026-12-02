import { useId, useRef, useState } from 'react'
import { fechaActualHotel } from '../../utils/vigenciaReserva'

const mesEnEspanol = new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const diaEnEspanol = new Intl.DateTimeFormat('es-BO', { dateStyle: 'long', timeZone: 'UTC' })
const fechaBreve = new Intl.DateTimeFormat('es-BO', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
const dias = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do']
const indiceMes = (fecha: string) => new Date(`${fecha.slice(0, 7)}-01T00:00:00Z`)

type Props = { etiqueta: string; valor: string; cambiar: (fecha: string) => void; min?: string; max?: string }

export default function CalendarioCliente({ etiqueta, valor, cambiar, min, max }: Props) {
  const fechaSeleccionada = valor ? new Date(`${valor}T00:00:00Z`) : null
  const seleccionValida = fechaSeleccionada && Number.isFinite(fechaSeleccionada.valueOf())
  const mesInicial = () => indiceMes((seleccionValida && valor) || min || max || fechaActualHotel())
  const [mes, setMes] = useState(mesInicial)
  const id = useId()
  const desplegable = useRef<HTMLDetailsElement>(null)
  const resumen = useRef<HTMLElement>(null)
  const primerDia = (mes.getUTCDay() + 6) % 7
  const cantidad = new Date(Date.UTC(mes.getUTCFullYear(), mes.getUTCMonth() + 1, 0)).getUTCDate()
  const moverMes = (paso: number) => setMes(new Date(Date.UTC(mes.getUTCFullYear(), mes.getUTCMonth() + paso, 1)))
  const seleccionar = (fecha: string) => {
    cambiar(fecha)
    if (desplegable.current) desplegable.current.open = false
    resumen.current?.focus()
  }

  return (
    <details className="calendario-cliente" ref={desplegable}
      onToggle={evento => {
        if (evento.currentTarget.open) setMes(mesInicial())
      }}
      onBlur={evento => {
        if (!evento.currentTarget.contains(evento.relatedTarget)) evento.currentTarget.open = false
      }}
      onKeyDown={evento => {
        if (evento.key === 'Escape' && evento.currentTarget.open) {
          evento.stopPropagation()
          evento.currentTarget.open = false
          resumen.current?.focus()
        }
      }}>
      <summary aria-labelledby={`${id}-etiqueta ${id}-valor`} ref={resumen}>
        <span id={`${id}-etiqueta`} className="calendario-etiqueta">{etiqueta}</span>
        <span id={`${id}-valor`} className="calendario-valor">
          {fechaSeleccionada && seleccionValida ? fechaBreve.format(fechaSeleccionada) : 'dd/mm/aaaa'}
        </span>
      </summary>
      <div className="calendario-panel" role="group" aria-label={`Calendario de ${etiqueta}`}>
        <div className="calendario-mes">
          <button type="button" onClick={() => moverMes(-1)} aria-label="Mes anterior" disabled={Boolean(min && mes <= indiceMes(min))}>‹</button>
          <strong aria-live="polite">{mesEnEspanol.format(mes)}</strong>
          <button type="button" onClick={() => moverMes(1)} aria-label="Mes siguiente" disabled={Boolean(max && mes >= indiceMes(max))}>›</button>
        </div>
        <div className="calendario-dias">
          {dias.map(dia => <span key={dia} aria-hidden="true">{dia}</span>)}
          {Array.from({ length: primerDia }, (_, indice) => <span key={`vacio-${indice}`} />)}
          {Array.from({ length: cantidad }, (_, indice) => {
            const dia = new Date(Date.UTC(mes.getUTCFullYear(), mes.getUTCMonth(), indice + 1))
            const fecha = dia.toISOString().slice(0, 10)
            return <button type="button" key={fecha} aria-label={diaEnEspanol.format(dia)} aria-pressed={valor === fecha}
              disabled={Boolean((min && fecha < min) || (max && fecha > max))} onClick={() => seleccionar(fecha)}>{indice + 1}</button>
          })}
        </div>
        {valor && <button type="button" className="calendario-limpiar" onClick={() => seleccionar('')}>Quitar fecha</button>}
      </div>
    </details>
  )
}
