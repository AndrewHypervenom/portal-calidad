import { createHash, randomBytes, randomUUID } from 'node:crypto'
import * as usuarios from '../repositorios/usuariosRepositorio'
import type { Usuario } from '../rutas/tipos'
import { cifrar, coincide, temporal, validarNueva } from './claves'

export const INACTIVIDAD_MIN = 30
const SESION_MAX_HORAS = 12
const CACHE_MS = 30_000
const MAX_INTENTOS = 5
const BLOQUEO_MS = 15 * 60_000

const huella = (token: string) => createHash('sha256').update(token).digest('hex')

const cache = new Map<string, { usuario: Usuario; hasta: number }>()
const intentos = new Map<string, { n: number; desde: number }>()
let hashFicticio: Promise<string> | null = null

function olvidar(usuarioId: string) {
  for (const [k, v] of cache) if (v.usuario.id === usuarioId) cache.delete(k)
}

function bloqueado(correo: string) {
  const i = intentos.get(correo)
  return !!i && i.n >= MAX_INTENTOS && Date.now() - i.desde < BLOQUEO_MS
}

function fallo(correo: string) {
  const i = intentos.get(correo)
  if (!i || Date.now() - i.desde > BLOQUEO_MS) intentos.set(correo, { n: 1, desde: Date.now() })
  else i.n++
}

export class ErrorAuth extends Error {
  constructor(
    public status: number,
    mensaje: string,
  ) {
    super(mensaje)
  }
}

export async function ingresar(correoIn: string, clave: string, origen: { ip: string; dispositivo: string }) {
  const correo = correoIn.trim().toLowerCase()
  if (bloqueado(correo)) throw new ErrorAuth(429, 'Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.')
  const u = await usuarios.porCorreo(correo)
  hashFicticio ??= cifrar(randomUUID())
  const ok = await coincide(clave, u?.claveHash ?? (await hashFicticio))
  if (!u || !ok) {
    fallo(correo)
    throw new ErrorAuth(401, 'Correo o contraseña incorrectos.')
  }
  if (!u.activo) throw new ErrorAuth(403, 'Tu usuario está desactivado. Contacta al administrador.')
  intentos.delete(correo)
  const token = randomBytes(32).toString('base64url')
  await usuarios.crearSesion({ tokenHash: huella(token), usuarioId: u.id, horas: SESION_MAX_HORAS, ...origen })
  void usuarios.limpiarSesionesVencidas(INACTIVIDAD_MIN).catch(() => {})
  const { claveHash: _, ...usuario } = u
  return { token, usuario }
}

export async function verificar(token: string): Promise<Usuario | null> {
  if (!token) return null
  const guardado = cache.get(token)
  if (guardado && guardado.hasta > Date.now()) return guardado.usuario
  const usuario = await usuarios.usarSesion(huella(token), INACTIVIDAD_MIN)
  if (!usuario) {
    cache.delete(token)
    return null
  }
  if (cache.size > 500) cache.clear()
  cache.set(token, { usuario, hasta: Date.now() + CACHE_MS })
  return usuario
}

export async function salir(token: string) {
  cache.delete(token)
  await usuarios.borrarSesion(huella(token))
}

export async function cambiarClave(usuarioId: string, token: string, actual: string, nueva: string): Promise<Usuario> {
  const u = await usuarios.porId(usuarioId)
  if (!u || !(await coincide(actual, u.claveHash))) throw new ErrorAuth(400, 'La contraseña actual no es correcta.')
  const invalida = validarNueva(nueva)
  if (invalida) throw new ErrorAuth(400, invalida)
  if (actual === nueva) throw new ErrorAuth(400, 'La nueva contraseña debe ser distinta a la actual.')
  await usuarios.cambiarClave(usuarioId, await cifrar(nueva), false)
  await usuarios.borrarSesionesDe(usuarioId, huella(token))
  olvidar(usuarioId)
  const { claveHash: _, ...usuario } = u
  return { ...usuario, debeCambiarClave: false }
}

export async function crearUsuario(d: { nombre: string; correo: string; rol: Usuario['rol']; analistaId: string | null }) {
  const clave = temporal()
  const id = await usuarios.crear({ ...d, claveHash: await cifrar(clave) })
  return { id, claveTemporal: clave }
}


export function refrescarUsuario(usuarioId: string) {
  olvidar(usuarioId)
}

export async function cerrarSesionesDe(usuarioId: string) {
  await usuarios.borrarSesionesDe(usuarioId)
  olvidar(usuarioId)
}

export async function restablecerClave(usuarioId: string) {
  const clave = temporal()
  await usuarios.cambiarClave(usuarioId, await cifrar(clave), true)
  await usuarios.borrarSesionesDe(usuarioId)
  olvidar(usuarioId)
  return clave
}