import { useSyncExternalStore } from 'react'
import type { Perfil } from './usuarios'
import { avisar } from '../components/feedback'

export interface EstadoSesion {
  cargando: boolean
  perfil: Perfil | null
  error: string | null
  aviso: string | null
  cambiandoClave: boolean
}

let estado: EstadoSesion = { cargando: true, perfil: null, error: null, aviso: null, cambiandoClave: false }
let claveTemporal = ''
const oyentes = new Set<() => void>()

function set(parcial: Partial<EstadoSesion>) {
  estado = { ...estado, ...parcial }
  for (const fn of oyentes) fn()
}

async function pedir<T>(ruta: string, init: RequestInit = {}) {
  const r = await fetch(ruta, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
  })
  const cuerpo = (await r.json().catch(() => ({}))) as T & { error?: string }
  return { ok: r.ok, status: r.status, cuerpo }
}

async function restaurar() {
  for (const almacen of [localStorage, sessionStorage]) {
    for (const clave of Object.keys(almacen)) if (clave.startsWith('sb-') && clave.endsWith('-auth-token')) almacen.removeItem(clave)
  }
  try {
    const r = await pedir<Perfil>('/api/auth/yo')
    set({ cargando: false, perfil: r.ok ? r.cuerpo : null })
  } catch {
    set({ cargando: false, error: 'No hay conexión con el servidor del portal.' })
  }
}
void restaurar()

export async function iniciarSesion(correo: string, clave: string): Promise<boolean> {
  set({ error: null, aviso: null })
  try {
    const r = await pedir<Perfil>('/api/auth/ingresar', { method: 'POST', body: JSON.stringify({ correo, clave }) })
    if (!r.ok) {
      set({ error: r.cuerpo.error || 'No se pudo iniciar sesión.' })
      return false
    }
    claveTemporal = r.cuerpo.debeCambiarClave ? clave : ''
    registrarActividad()
    set({ perfil: r.cuerpo, cambiandoClave: false })
    return true
  } catch {
    set({ error: 'No hay conexión con el servidor del portal.' })
    return false
  }
}

export async function cerrarSesion(mensaje?: string) {
  if (estado.perfil) void pedir('/api/auth/salir', { method: 'POST' }).catch(() => {})
  claveTemporal = ''
  set({ perfil: null, error: mensaje ?? null, aviso: null, cambiandoClave: false })
}

export async function cambiarClave(actual: string, nueva: string): Promise<string | null> {
  try {
    const r = await pedir<Perfil>('/api/auth/clave', { method: 'POST', body: JSON.stringify({ actual, nueva }) })
    if (r.status === 401) {
      await cerrarSesion('Tu sesión venció. Vuelve a iniciar sesión.')
      return null
    }
    if (!r.ok) return r.cuerpo.error || 'No se pudo cambiar la contraseña.'
    claveTemporal = ''
    set({ perfil: r.cuerpo, cambiandoClave: false })
    avisar({ tipo: 'exito', titulo: 'Contraseña actualizada' })
    return null
  } catch {
    return 'No hay conexión con el servidor del portal.'
  }
}

export const claveTemporalIngresada = () => claveTemporal
export const abrirCambioClave = () => set({ cambiandoClave: true })
export const cerrarCambioClave = () => set({ cambiandoClave: false })

const suscribir = (fn: () => void) => {
  oyentes.add(fn)
  return () => {
    oyentes.delete(fn)
  }
}
const leer = () => estado

export function useSesion(): EstadoSesion {
  return useSyncExternalStore(suscribir, leer, leer)
}

const INACTIVIDAD_MS = 30 * 60 * 1000
const AVISO_MS = 2 * 60 * 1000
const LATIDO_MS = 4 * 60 * 1000

const tiempoTexto = (ms: number) => (ms >= 60_000 ? `${Math.round(ms / 60_000)} minuto${ms >= 120_000 ? 's' : ''}` : `${Math.round(ms / 1000)} segundos`)
let ultimaActividad = Date.now()
let ultimoLatido = Date.now()
let avisado = false

function registrarActividad() {
  ultimaActividad = Date.now()
  avisado = false
  if (estado.perfil && Date.now() - ultimoLatido > LATIDO_MS) {
    ultimoLatido = Date.now()
    void pedir('/api/auth/latido', { method: 'POST' })
      .then((r) => {
        if (r.status === 401) void cerrarSesion('Tu sesión venció. Vuelve a iniciar sesión.')
      })
      .catch(() => {})
  }
}

for (const evento of ['pointerdown', 'pointermove', 'keydown', 'scroll', 'touchstart'] as const) {
  window.addEventListener(evento, registrarActividad, { passive: true, capture: true })
}

function revisarInactividad() {
  if (!estado.perfil) return
  const inactivo = Date.now() - ultimaActividad
  if (inactivo >= INACTIVIDAD_MS) {
    avisado = false
    void cerrarSesion(`Tu sesión se cerró después de ${tiempoTexto(INACTIVIDAD_MS)} sin actividad.`)
  } else if (inactivo >= INACTIVIDAD_MS - AVISO_MS && !avisado) {
    avisado = true
    avisar({
      tipo: 'info',
      titulo: 'Tu sesión se cerrará pronto',
      texto: `Por inactividad, en ${tiempoTexto(AVISO_MS)}. Mueve el mouse o presiona una tecla para seguir conectado.`,
      duracion: AVISO_MS,
    })
  }
}

setInterval(revisarInactividad, 5_000)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') revisarInactividad()
})