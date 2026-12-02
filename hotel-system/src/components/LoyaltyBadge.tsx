import type { NivelFidelidad } from '../types'

export type BadgeVariant = 'card' | 'mini' | 'inline'

interface Props {
  nivel: NivelFidelidad | null
  reservas: number
  puntos: number
  gastado?: number
  variant?: BadgeVariant
}

const NIVELES: Record<NivelFidelidad, {
  siguiente: NivelFidelidad | null
  reservasNecesarias: number | null
  beneficios: string[]
}> = {
  Visitante: {
    siguiente: 'Bronce',
    reservasNecesarias: 0,
    beneficios: ['Acceso a reservas online', 'Pre check-in digital'],
  },
  Bronce: {
    siguiente: 'Plata',
    reservasNecesarias: 1,
    beneficios: ['5% descuento en próxima reserva', 'Pre check-in prioritario'],
  },
  Plata: {
    siguiente: 'Oro',
    reservasNecesarias: 3,
    beneficios: ['5% descuento en reservas', 'Check-out tardío gratis (14:00)', 'Bienvenida especial'],
  },
  Oro: {
    siguiente: 'Platino',
    reservasNecesarias: 6,
    beneficios: ['10% descuento en reservas', 'Check-out tardío gratis', 'Upgrade de habitación*', '15% descuento en Spa'],
  },
  Platino: {
    siguiente: 'Diamante',
    reservasNecesarias: 10,
    beneficios: ['15% descuento en reservas', 'Noche gratis cada 5 reservas', 'Check-in/out prioritario', 'Acceso a suite lounge', 'Upgrade garantizado'],
  },
  Diamante: {
    siguiente: null,
    reservasNecesarias: null,
    beneficios: ['20% descuento permanente', 'Butler personal', 'Traslado VIP aeropuerto', 'Acceso a todas las suites', 'Atención preferencial 24/7', 'Invitaciones a eventos exclusivos'],
  },
}

const tonos: Record<NivelFidelidad, string> = {
  Visitante: 'visitante', Bronce: 'bronce', Plata: 'plata', Oro: 'oro', Platino: 'platino', Diamante: 'diamante',
}

export default function LoyaltyBadge({ nivel, reservas, puntos, gastado, variant = 'card' }: Props) {
  const rango = nivel && NIVELES[nivel] ? nivel : 'Visitante'
  const config = NIVELES[rango]
  const siguiente = config.siguiente
  const meta = siguiente ? NIVELES[siguiente].reservasNecesarias : null
  const inicio = config.reservasNecesarias ?? 0
  const avance = meta != null && meta > inicio
    ? Math.max(0, Math.min(100, Math.round((reservas - inicio) * 100 / (meta - inicio))))
    : 0

  if (variant !== 'card') return (
    <span className="recompensas-insignia" data-rango={tonos[rango]}>{rango}{variant === 'inline' && ` · ${puntos.toLocaleString('es-BO')} pts`}</span>
  )

  return (
    <section className="recompensas" data-rango={tonos[rango]}>
      <header className="recompensas-cabecera">
        <span className="recompensas-sello" aria-hidden="true">GH</span>
        <div><p>Grand Rewards</p><h2>{rango}</h2></div>
        <div className="recompensas-saldo">
          <strong>{puntos.toLocaleString('es-BO')} puntos</strong>
          <span>{reservas} {reservas === 1 ? 'estadía completada' : 'estadías completadas'}</span>
          {gastado != null && gastado > 0 && <span>Bs. {gastado.toLocaleString('es-BO')} en estadías</span>}
        </div>
      </header>
      {siguiente && meta != null && (
        <div className="recompensas-progreso">
          <label>Progreso hacia {siguiente}<progress value={avance} max={100} /></label>
          {reservas < meta && <p>{meta - reservas} {meta - reservas === 1 ? 'estadía restante' : 'estadías restantes'}</p>}
        </div>
      )}
      <h3>Beneficios de {rango}</h3>
      <ul>{config.beneficios.map(beneficio => <li key={beneficio}>{beneficio}</li>)}</ul>
      {config.beneficios.some(beneficio => beneficio.includes('*')) && <p className="recompensas-nota">* Sujeto a disponibilidad.</p>}
    </section>
  )
}
