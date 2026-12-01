import type { TipoDoc } from '../lib/types'

export interface Firmante {
  id: string
  etiqueta: string
  corto: string
  campoNombre: string
  analista?: boolean
}

export const FIRMANTES: Record<TipoDoc, Firmante[]>
export function firmanteDe(tipo: TipoDoc, id: string): Firmante | undefined