import { randomUUID } from 'node:crypto'
import { OPS_SOLO_ADMIN } from '../servicios/permisos'
import { ErrorHttp, hoyLocal, json, leerCuerpo } from '../http'
import { ejecutar, estado, reiniciarDesdeSeed, suscribir, type Operacion } from '../servicios/portalServicio'
import { verificarEscritura, vistaPara } from '../servicios/visibilidad'
import type { Manejador } from './tipos'

export const rutasPortal: Manejador = async ({ req, res, url, usuario }) => {
  const db = estado()

  if (req.method === 'GET' && url.pathname === '/api/salud') {
    json(res, 200, { ok: true, rev: db.rev })
    return true
  }

  if (req.method === 'GET' && url.pathname === '/api/estado') {
    json(res, 200, vistaPara(db, usuario))
    return true
  }

  if (req.method === 'GET' && url.pathname === '/api/eventos') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.write(`retry: 3000\nevent: hola\ndata: ${JSON.stringify({ rev: db.rev })}\n\n`)
    const quitar = suscribir(res, usuario)
    const latido = setInterval(() => res.write(': latido\n\n'), 25000)
    req.on('close', () => {
      clearInterval(latido)
      quitar()
    })
    return true
  }

  if (req.method === 'GET' && url.pathname === '/api/respaldo') {
    if (usuario.rol !== 'admin') throw new ErrorHttp(403, 'Solo el administrador puede descargar respaldos.')
    json(res, 200, db, { 'Content-Disposition': `attachment; filename="portal-calidad-${hoyLocal()}.json"` })
    return true
  }

  if (req.method === 'POST' && url.pathname === '/api/op') {
    const cuerpo = await leerCuerpo(req)
    if (OPS_SOLO_ADMIN.has(cuerpo.op) && usuario.rol !== 'admin') throw new ErrorHttp(403, 'Tu rol no tiene permiso para esta acción.')
    verificarEscritura(db, usuario, String(cuerpo.op), cuerpo.payload)
    let op: Operacion = {
      opId: String(cuerpo.opId || randomUUID()),
      op: String(cuerpo.op),
      payload: cuerpo.payload,
      por: usuario.nombre,
      now: new Date().toISOString(),
      usuarioId: usuario.id,
    }
    if (op.op === 'datos.reiniciar') op = { ...op, op: 'datos.restaurar', payload: { db: reiniciarDesdeSeed() } }
    if (op.op === 'datos.restaurar' && (!op.payload?.db?.evaluaciones || !op.payload?.db?.catalogo)) {
      throw new ErrorHttp(400, 'El archivo de respaldo no tiene el formato del portal.')
    }
    const mensaje = await ejecutar(op)
    json(res, 200, { ok: true, ...mensaje })
    return true
  }

  return false
}