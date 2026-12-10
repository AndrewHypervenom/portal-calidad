import { ErrorHttp, json, leerCuerpo } from '../http'
import * as servicio from '../servicios/usuariosServicio'
import type { Manejador } from './tipos'

const RUTA_ID = /^\/api\/usuarios\/([0-9a-f-]{36})(\/restablecer)?$/i

export const rutasUsuarios: Manejador = async ({ req, res, url, usuario }) => {
  if (url.pathname !== '/api/usuarios' && !url.pathname.startsWith('/api/usuarios/')) return false
  if (usuario.rol !== 'admin') throw new ErrorHttp(403, 'Solo un administrador puede gestionar usuarios.')

  if (url.pathname === '/api/usuarios') {
    if (req.method === 'GET') {
      json(res, 200, await servicio.listar())
      return true
    }
    if (req.method === 'POST') {
      json(res, 200, await servicio.crear(usuario, await leerCuerpo(req)))
      return true
    }
  }

  const m = RUTA_ID.exec(url.pathname)
  if (m && !m[2] && req.method === 'PATCH') {
    json(res, 200, await servicio.actualizar(usuario, m[1], await leerCuerpo(req)))
    return true
  }
  if (m && !m[2] && req.method === 'DELETE') {
    json(res, 200, await servicio.eliminar(usuario, m[1]))
    return true
  }
  if (m && m[2] && req.method === 'POST') {
    json(res, 200, await servicio.restablecer(usuario, m[1]))
    return true
  }
  return false
}
