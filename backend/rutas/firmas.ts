import { randomUUID } from 'node:crypto'
import { FIRMANTES, firmanteDe } from '../../src/shared/firmantes.js'
import { ErrorHttp, json, leerCuerpo } from '../http'
import { enlaces, firmasGuardadas } from '../servicios/almacenesFirmas'
import { ejecutar, estado } from '../servicios/portalServicio'
import { documentoVisible } from '../servicios/visibilidad'
import type { Manejador } from './tipos'

export const rutasFirmas: Manejador = async ({ req, res, url, usuario }) => {
  const db = estado()

  if (url.pathname === '/api/firmas/enlaces') {
    if (req.method === 'GET') {
      const doc = db.documentos.find((d) => d.id === url.searchParams.get('documentoId'))
      if (!doc || !documentoVisible(db, usuario, doc)) throw new ErrorHttp(404, 'El documento no existe.')
      json(res, 200, await enlaces.listar(doc.id))
      return true
    }
    if (req.method === 'POST') {
      const cuerpo = await leerCuerpo(req)
      const doc = db.documentos.find((d) => d.id === cuerpo.documentoId)
      if (!doc || doc.anulado || !documentoVisible(db, usuario, doc)) throw new ErrorHttp(404, 'El documento no existe o está anulado.')
      const firmante = firmanteDe(doc.tipo, String(cuerpo.firmante || ''))
      if (!firmante) throw new ErrorHttp(400, 'Ese firmante no existe en este documento.')
      if (firmante.analista) throw new ErrorHttp(400, 'El analista de calidad firma con su firma guardada, no por enlace.')
      if (doc.firmas?.[firmante.id]) throw new ErrorHttp(409, `${firmante.corto} ya firmó este documento.`)
      if (!String(doc.campos?.[firmante.campoNombre] || '').trim()) {
        throw new ErrorHttp(400, `Escribe el nombre de ${firmante.corto.toLowerCase()} en el documento antes de generar su enlace.`)
      }
      json(res, 200, await enlaces.crear({ documentoId: doc.id, firmante: firmante.id, por: usuario.nombre, porId: usuario.id }))
      return true
    }
  }

  const mRevocar = /^\/api\/firmas\/enlaces\/([\w-]+)$/.exec(url.pathname)
  if (mRevocar && req.method === 'DELETE') {
    const documentoId = await enlaces.documentoDe(mRevocar[1])
    const doc = db.documentos.find((d) => d.id === documentoId)
    if (!doc || !documentoVisible(db, usuario, doc) || !(await enlaces.revocar(mRevocar[1]))) throw new ErrorHttp(404, 'El enlace no existe o ya no está activo.')
    json(res, 200, { ok: true })
    return true
  }

  if (url.pathname === '/api/mi-firma') {
    if (req.method === 'GET') {
      json(res, 200, await firmasGuardadas.obtener(usuario.id))
      return true
    }
    if (req.method === 'PUT') {
      const error = await firmasGuardadas.guardar(usuario.id, (await leerCuerpo(req)).img)
      if (error) throw new ErrorHttp(400, error)
      json(res, 200, await firmasGuardadas.obtener(usuario.id))
      return true
    }
    if (req.method === 'DELETE') {
      await firmasGuardadas.borrar(usuario.id)
      json(res, 200, { ok: true })
      return true
    }
  }

  if (url.pathname === '/api/firmas/analista' && req.method === 'POST') {
    const cuerpo = await leerCuerpo(req)
    const doc = db.documentos.find((d) => d.id === cuerpo.documentoId)
    if (!doc || doc.anulado) throw new ErrorHttp(404, 'El documento no existe o está anulado.')
    const firmante = FIRMANTES[doc.tipo]?.find((f) => f.analista)
    if (!firmante) throw new ErrorHttp(400, 'Este documento no lleva firma del analista.')
    if (doc.firmas?.[firmante.id]) throw new ErrorHttp(409, 'El analista ya firmó este documento.')
    const ev = db.evaluaciones.find((e) => e.id === doc.evaluacionId)
    if (!usuario.analistaId || ev?.analistaId !== usuario.analistaId) {
      throw new ErrorHttp(403, 'Solo el analista que hizo la evaluación puede firmar este documento.')
    }
    const guardada = await firmasGuardadas.obtener(usuario.id)
    if (!guardada) throw new ErrorHttp(400, 'Primero sube tu firma en Mi perfil.')
    const analista = db.analistas.find((a) => a.id === usuario.analistaId)
    const ahora = new Date().toISOString()
    const firma = { nombre: analista?.nombre || usuario.nombre, img: guardada.img, fecha: ahora, metodo: 'guardada' }
    const mensaje = await ejecutar({
      opId: randomUUID(),
      op: 'documento.guardar',
      payload: { ...doc, firmas: { ...(doc.firmas || {}), [firmante.id]: firma } },
      por: usuario.nombre,
      now: ahora,
      usuarioId: usuario.id,
    })
    json(res, 200, { ok: true, ...mensaje })
    return true
  }

  return false
}
