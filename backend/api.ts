import type { IncomingMessage, ServerResponse } from 'node:http'
import { ErrorHttp, cookieBorrada, json, origenPermitido, tokenDe } from './http'
import { rutaIngreso, rutasSesion } from './rutas/auth'
import { firmaPublica } from './rutas/firmaPublica'
import { rutasFirmas } from './rutas/firmas'
import { rutasPortal } from './rutas/portal'
import type { Manejador } from './rutas/tipos'
import { rutasUsuarios } from './rutas/usuarios'
import { ErrorAuth, verificar } from './servicios/authServicio'

const PRIVADAS: Manejador[] = [rutasPortal, rutasFirmas, rutasUsuarios]

export async function api(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url || '/', 'http://localhost')
  try {
    if (!origenPermitido(req)) return json(res, 403, { error: 'Solicitud de otro sitio no permitida.' })
    if (await firmaPublica({ req, res, url })) return
    if (await rutaIngreso({ req, res, url })) return

    const token = tokenDe(req)
    const usuario = await verificar(token)
    if (!usuario) return json(res, 401, { error: 'Sesión no válida o vencida. Vuelve a iniciar sesión.' }, token ? { 'Set-Cookie': cookieBorrada(req) } : {})

    const ctx = { req, res, url, usuario, token }
    if (await rutasSesion(ctx)) return
    if (usuario.debeCambiarClave) return json(res, 403, { error: 'Debes cambiar tu contraseña temporal antes de continuar.', cambiarClave: true })

    for (const manejar of PRIVADAS) if (await manejar(ctx)) return
    json(res, 404, { error: 'Ruta de API no encontrada' })
  } catch (err) {
    if (err instanceof ErrorHttp) return json(res, err.status, { error: err.message, ...err.extra })
    if (err instanceof ErrorAuth) return json(res, err.status, { error: err.message })
    console.error('[api]', req.method, url.pathname, err)
    json(res, 500, { error: 'Ocurrió un error interno. Intenta de nuevo o avisa al administrador.' })
  }
}