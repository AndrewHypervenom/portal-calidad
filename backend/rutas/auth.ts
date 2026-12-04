import { cookieBorrada, cookieSesion, ipDe, json, leerCuerpo } from '../http'
import { cambiarClave, ingresar, salir } from '../servicios/authServicio'
import type { Contexto, Manejador, Usuario } from './tipos'

export const aPerfil = (u: Usuario) => ({
  id: u.id,
  nombre: u.nombre,
  correo: u.correo,
  rol: u.rol,
  analista_id: u.analistaId,
  activo: u.activo,
  debeCambiarClave: u.debeCambiarClave,
})

export const rutaIngreso: Manejador<Omit<Contexto, 'usuario' | 'token'>> = async ({ req, res, url }) => {
  if (url.pathname !== '/api/auth/ingresar' || req.method !== 'POST') return false
  const cuerpo = await leerCuerpo(req)
  const r = await ingresar(String(cuerpo.correo || '').slice(0, 200), String(cuerpo.clave || ''), {
    ip: ipDe(req),
    dispositivo: String(req.headers['user-agent'] || '').slice(0, 300),
  })
    json(res, 200, aPerfil(r.usuario), { 'Set-Cookie': cookieSesion(req, r.token) })
  return true
}

export const rutasSesion: Manejador = async ({ req, res, url, usuario, token }) => {
  if (url.pathname === '/api/auth/yo' && req.method === 'GET') {
    json(res, 200, aPerfil(usuario))
    return true
  }
  if (url.pathname === '/api/auth/latido' && req.method === 'POST') {
    json(res, 200, { ok: true })
    return true
  }
  if (url.pathname === '/api/auth/salir' && req.method === 'POST') {
    await salir(token)
        json(res, 200, { ok: true }, { 'Set-Cookie': cookieBorrada(req) })
    return true
  }
  if (url.pathname === '/api/auth/clave' && req.method === 'POST') {
    const cuerpo = await leerCuerpo(req)
    const actualizado = await cambiarClave(usuario.id, token, String(cuerpo.actual || ''), String(cuerpo.nueva || ''))
    json(res, 200, aPerfil(actualizado))
    return true
  }
  return false
}