import { randomUUID } from 'node:crypto'
import type { Analista } from '../../src/lib/types'
import * as usuarios from '../repositorios/usuariosRepositorio'
import type { Usuario } from '../rutas/tipos'
import { ErrorAuth, cerrarSesionesDe, crearUsuario, refrescarUsuario, restablecerClave } from './authServicio'
import { ejecutar, estado } from './portalServicio'

const ROLES: Usuario['rol'][] = ['admin', 'analista']
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validar(cuerpo: any, analistaActual: string | null = null) {
  const nombre = String(cuerpo.nombre || '').trim().slice(0, 120)
  const correo = String(cuerpo.correo || '').trim().toLowerCase()
  const rol = cuerpo.rol as Usuario['rol']
  const nuevoAnalista = cuerpo.nuevoAnalista === true
  const analistaId = nuevoAnalista ? null : cuerpo.analistaId ? String(cuerpo.analistaId) : null
  if (!nombre) throw new ErrorAuth(400, 'Escribe el nombre del usuario.')
  if (!CORREO.test(correo)) throw new ErrorAuth(400, 'Escribe un correo válido.')
  if (!ROLES.includes(rol)) throw new ErrorAuth(400, 'El rol no es válido.')
  if (rol === 'analista' && !analistaId && !nuevoAnalista) throw new ErrorAuth(400, 'Un usuario analista debe estar vinculado a un analista de calidad.')
  if (analistaId && analistaId !== analistaActual && !estado().analistas.some((a) => a.id === analistaId)) {
    throw new ErrorAuth(400, 'El analista seleccionado no existe.')
  }
  return { nombre, correo, rol, analistaId, nuevoAnalista }
}

async function correoLibre(correo: string, exceptoId?: string) {
  const otro = await usuarios.porCorreo(correo)
  if (otro && otro.id !== exceptoId) throw new ErrorAuth(409, 'Ya existe un usuario con ese correo.')
}

async function analistaLibre(analistaId: string | null, exceptoId?: string) {
  if (!analistaId) return
  const otro = await usuarios.usuarioDeAnalista(analistaId, exceptoId)
  if (otro) throw new ErrorAuth(409, `Ese analista ya está vinculado al usuario ${otro}.`)
}

function idPara(nombre: string) {
  const base = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'analista'
  const usados = new Set(estado().analistas.map((a) => a.id))
  let id = base
  for (let n = 2; usados.has(id); n++) id = `${base}-${n}`
  return id
}

async function guardarAnalista(analista: Analista, admin: Usuario) {
  await ejecutar({ opId: randomUUID(), op: 'analista.guardar', payload: analista, por: admin.nombre, now: new Date().toISOString(), usuarioId: admin.id })
}

async function crearAnalista(nombre: string, admin: Usuario) {
  const id = idPara(nombre)
  await guardarAnalista({ id, nombre, corto: nombre.split(/\s+/)[0], activo: true, alias: [] }, admin)
  return id
}

async function renombrarAnalista(analistaId: string, anterior: string, nombre: string, admin: Usuario) {
  const a = estado().analistas.find((x) => x.id === analistaId)
  if (!a || a.nombre === nombre) return
  await guardarAnalista({ ...a, nombre, corto: a.corto === anterior ? nombre : a.corto }, admin)
}

export function listar() {
  return usuarios.listar()
}

export async function crear(admin: Usuario, cuerpo: any) {
  const d = validar(cuerpo)
  await correoLibre(d.correo)
  await analistaLibre(d.analistaId)
  const analistaId = d.nuevoAnalista ? await crearAnalista(d.nombre, admin) : d.analistaId
  return crearUsuario({ nombre: d.nombre, correo: d.correo, rol: d.rol, analistaId })
}

export async function actualizar(admin: Usuario, id: string, cuerpo: any) {
  const actual = await usuarios.porId(id)
  if (!actual) throw new ErrorAuth(404, 'El usuario no existe.')
  const d = validar(cuerpo, actual.analistaId)
  const activo = cuerpo.activo !== false
  if (id === admin.id && (d.rol !== 'admin' || !activo)) {
    throw new ErrorAuth(400, 'No puedes quitarte el rol de administrador ni desactivar tu propio usuario.')
  }
  const dejaDeSerAdmin = actual.rol === 'admin' && actual.activo && (d.rol !== 'admin' || !activo)
  if (dejaDeSerAdmin && (await usuarios.contarAdminsActivos()) <= 1) throw new ErrorAuth(400, 'Debe quedar al menos un administrador activo.')
  await correoLibre(d.correo, id)
  await analistaLibre(d.analistaId, id)
  const analistaId = d.nuevoAnalista ? await crearAnalista(d.nombre, admin) : d.analistaId
  if (analistaId && !d.nuevoAnalista && d.nombre !== actual.nombre) await renombrarAnalista(analistaId, actual.nombre, d.nombre, admin)
  await usuarios.actualizar(id, { nombre: d.nombre, correo: d.correo, rol: d.rol, analistaId, activo })
  if (!activo || d.rol !== actual.rol) await cerrarSesionesDe(id)
  else refrescarUsuario(id)
  return { ok: true }
}

export async function eliminar(admin: Usuario, id: string) {
  if (id === admin.id) throw new ErrorAuth(400, 'No puedes eliminar tu propio usuario.')
  const u = await usuarios.porId(id)
  if (!u) throw new ErrorAuth(404, 'El usuario no existe.')
  if (u.activo) throw new ErrorAuth(400, 'Desactiva el usuario antes de eliminarlo.')
  await cerrarSesionesDe(id)
  if (!(await usuarios.eliminar(id))) throw new ErrorAuth(400, 'No se pudo eliminar el usuario.')
  return { ok: true }
}

export async function restablecer(admin: Usuario, id: string) {
  if (id === admin.id) throw new ErrorAuth(400, 'Para tu propia contraseña usa “Cambiar contraseña” en Mi perfil.')
  const u = await usuarios.porId(id)
  if (!u) throw new ErrorAuth(404, 'El usuario no existe.')
  return { claveTemporal: await restablecerClave(id) }
}
