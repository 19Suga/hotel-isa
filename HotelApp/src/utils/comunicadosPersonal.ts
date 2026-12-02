import type { ComunicadoRecibido } from '../services/comunicadosPersonalService'

export function marcarLecturaLocal(items: ComunicadoRecibido[], id: string, leidoEn: string): ComunicadoRecibido[] {
  return items.map((item) => item.id === id && !item.leido ? { ...item, leido: true, leido_en: leidoEn } : item)
}

export function contarComunicadosSinLeer(items: ComunicadoRecibido[]): number {
  return items.reduce((total, item) => total + (item.leido ? 0 : 1), 0)
}
