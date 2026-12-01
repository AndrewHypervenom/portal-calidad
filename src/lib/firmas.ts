import { tokenSesion } from './sesion'

export type EstadoEnlace = 'activo' | 'firmado' | 'vencido' | 'revocado'

export interface EnlaceFirma {
  id: string
  documentoId: string
  firmante: string
  creadoPor: string
  creadoEn: string
  venceEn: string
  usadoEn: string | null
  revocadoEn: string | null
  estado: EstadoEnlace
}

export const ETIQUETA_ESTADO_ENLACE: Record<EstadoEnlace, string> = {
  activo: 'Pendiente de firma',
  firmado: 'Firmado',
  vencido: 'Vencido',
  revocado: 'Anulado',
}

async function api<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(ruta, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenSesion()}`, ...((init.headers as Record<string, string>) ?? {}) },
  })
  const cuerpo = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(cuerpo.error || 'No se pudo completar la acción')
  return cuerpo as T
}

export function urlFirma(token: string): string {
  return `${location.origin}${location.pathname}#/firmar/${token}`
}

export function listarEnlaces(documentoId: string) {
  return api<EnlaceFirma[]>(`/api/firmas/enlaces?documentoId=${encodeURIComponent(documentoId)}`)
}

export async function crearEnlace(documentoId: string, firmante: string) {
  const r = await api<{ token: string; enlace: EnlaceFirma }>('/api/firmas/enlaces', {
    method: 'POST',
    body: JSON.stringify({ documentoId, firmante }),
  })
  return { url: urlFirma(r.token), enlace: r.enlace }
}

export function revocarEnlace(id: string) {
  return api<{ ok: boolean }>(`/api/firmas/enlaces/${id}`, { method: 'DELETE' })
}

export interface FirmaGuardada {
  img: string
  actualizadoEn: string
}

export const obtenerMiFirma = () => api<FirmaGuardada | null>('/api/mi-firma')

export const guardarMiFirma = (img: string) => api<FirmaGuardada>('/api/mi-firma', { method: 'PUT', body: JSON.stringify({ img }) })

export const borrarMiFirma = () => api<{ ok: boolean }>('/api/mi-firma', { method: 'DELETE' })

export const firmarComoAnalista = (documentoId: string) => api<{ ok: boolean }>('/api/firmas/analista', { method: 'POST', body: JSON.stringify({ documentoId }) })