import { randomUUID } from 'node:crypto'
import type { Documento } from '../../src/lib/types'
import { EVALUADO, firmanteDe } from '../../src/shared/firmantes.js'
import { FIRMANTE_QUE_RESPONDE, MIN_MOTIVO_REPLICA, normalizarRespuesta, preguntasColaborador, respuestaValida, rubrosDisputables } from '../../src/documents/reglas'
import { ErrorHttp, ipDe, json, leerCuerpo } from '../http'
import { enlaces } from '../servicios/almacenesFirmas'
import { ejecutar, estado } from '../servicios/portalServicio'
import type { Contexto, Manejador } from './tipos'

const MENSAJES: Record<string, string> = {
  firmado: 'Este documento ya fue firmado.',
  vencido: 'Este enlace venció. Pide uno nuevo al área de Calidad.',
  revocado: 'Este enlace fue anulado. Pide uno nuevo al área de Calidad.',
  invalido: 'Este enlace no es válido.',
}

export const firmaPublica: Manejador<Omit<Contexto, 'usuario' | 'token'>> = async ({ req, res, url }) => {
  const m = /^\/api\/firma-publica\/([A-Za-z0-9_-]{20,})$/.exec(url.pathname)
  if (!m) return false

  const enlace = await enlaces.buscar(m[1])
  const est = enlace ? enlaces.estado(enlace) : 'invalido'
  if (!enlace || est !== 'activo') throw new ErrorHttp(410, MENSAJES[est], { estado: est })
  const doc = estado().documentos.find((d) => d.id === enlace.documentoId) as Documento | undefined
  if (!doc || doc.anulado) throw new ErrorHttp(410, 'El documento ya no está disponible.', { estado: 'invalido' })

  const ev = estado().evaluaciones.find((e) => e.id === doc.evaluacionId)
  const preguntas = FIRMANTE_QUE_RESPONDE[doc.tipo] === enlace.firmante ? preguntasColaborador(doc, ev) : []
  const esEvaluado = EVALUADO[doc.tipo] === enlace.firmante
  const rubros = esEvaluado ? rubrosDisputables(doc, estado().evaluaciones, estado().catalogo.items) : []

  if (req.method === 'GET') {
    json(res, 200, { doc, firmante: enlace.firmante, venceEn: enlace.venceEn, preguntas, pideAcuerdo: esEvaluado, rubros })
    return true
  }
  if (req.method !== 'POST') throw new ErrorHttp(405, 'Método no permitido')

  const cuerpo = await leerCuerpo(req)
  const nombre = String(doc.campos?.[firmanteDe(doc.tipo, enlace.firmante)?.campoNombre ?? ''] || '').trim().slice(0, 120)
  const img = String(cuerpo.img || '')
  const comentario = String(cuerpo.comentario || '').trim().slice(0, 1000)
  const metodo = cuerpo.metodo === 'imagen' ? 'imagen' : 'dibujo'
  if (!nombre || !img.startsWith('data:image/png;base64,') || img.length > 600_000) {
    throw new ErrorHttp(400, nombre ? 'Dibuja o sube tu firma.' : 'El documento no tiene tu nombre. Pide al área de Calidad que lo complete.')
  }
  if (doc.firmas?.[enlace.firmante]) throw new ErrorHttp(409, 'Este documento ya tiene tu firma.')
  const respuestas: Record<string, string> = {}
  for (const p of preguntas) {
    const valor = normalizarRespuesta(p, String(cuerpo.respuestas?.[p.id] ?? '')).slice(0, 2000)
    if (!respuestaValida(p, valor)) throw new ErrorHttp(400, `Responde: ${p.etiqueta}`)
    respuestas[p.id] = valor
  }

  let replica: Documento['replica']
  if (esEvaluado) {
    if (cuerpo.acuerdo !== true && cuerpo.acuerdo !== false) throw new ErrorHttp(400, 'Indica si estás de acuerdo con la evaluación.')
    if (cuerpo.acuerdo === false) {
      const validos = new Set(rubros.map((r) => `${r.evaluacionId}|${r.item}`))
      const elegidos = [...new Set(((Array.isArray(cuerpo.rubros) ? cuerpo.rubros : []) as unknown[]).map(String))].filter((r) => validos.has(r))
      if (rubros.length && !elegidos.length) throw new ErrorHttp(400, 'Marca los rubros con los que no estás de acuerdo.')
      if (comentario.length < MIN_MOTIVO_REPLICA) throw new ErrorHttp(400, 'Explica por qué no estás de acuerdo.')
      const ahoraReplica = new Date().toISOString()
      replica = {
        estado: 'pendiente',
        firmante: enlace.firmante,
        nombre,
        rubros: elegidos.map((r) => {
          const [evaluacionId, item] = r.split('|')
          return { evaluacionId, item }
        }),
        motivo: comentario,
        fecha: ahoraReplica,
      }
    }
  }

  const ahora = new Date().toISOString()
  const firma = { nombre, img, fecha: ahora, via: 'enlace', metodo, ...(comentario ? { comentario } : {}) }
  await ejecutar({
    opId: randomUUID(),
    op: 'documento.guardar',
    payload: { ...doc, campos: { ...doc.campos, ...respuestas }, firmas: { ...(doc.firmas || {}), [enlace.firmante]: firma }, ...(replica ? { replica } : {}) },
    por: `${nombre} (firma por enlace)`,
    now: ahora,
  })
  await enlaces.marcarUsado(enlace, { ip: ipDe(req), dispositivo: String(req.headers['user-agent'] || '').slice(0, 300) })
  json(res, 200, { ok: true })
  return true
}
