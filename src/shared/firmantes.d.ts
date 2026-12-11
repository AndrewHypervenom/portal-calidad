import type { TipoDoc } from '../lib/types'

export interface Firmante {
  id: string
  etiqueta: string
  corto: string
  campoNombre: string
  analista?: boolean
  obligatorio: boolean
}

export const FIRMANTES: Record<TipoDoc, Firmante[]>
export const EVALUADO: Record<TipoDoc, string>
export function firmanteDe(tipo: TipoDoc, id: string): Firmante | undefined
export function obligatorios(tipo: TipoDoc): Firmante[]
export function firmasCompletas(tipo: TipoDoc, firmas: Record<string, unknown> | undefined): boolean