import type { DB, Documento } from '../../src/lib/types'
import { ErrorHttp } from '../http'
import type { Usuario } from '../rutas/tipos'

export const esAdmin = (usuario: Usuario) => usuario.rol === 'admin'

function alcance(db: DB, analistaId: string | null) {
  const propias = new Set<string>()
  const agentes = new Set<string>()
  if (analistaId) {
    for (const e of db.evaluaciones) {
      if (e.analistaId !== analistaId) continue
      propias.add(e.id)
      agentes.add(e.agenteId)
    }
  }
  return { propias, agentes }
}

export function documentoVisible(db: DB, usuario: Usuario, doc: Documento) {
  if (esAdmin(usuario)) return true
  return !!usuario.analistaId && db.evaluaciones.some((e) => e.id === doc.evaluacionId && e.analistaId === usuario.analistaId)
}

export function vistaPara(db: DB, usuario: Usuario): DB {
  if (esAdmin(usuario)) return db
  const { propias, agentes } = alcance(db, usuario.analistaId)
  const documentos = db.documentos.filter((d) => propias.has(d.evaluacionId))
  const docsVisibles = new Set(documentos.map((d) => d.id))
  const seguimientos = Object.fromEntries(Object.entries(db.seguimientos).filter(([id]) => propias.has(id)))
  const actividad = db.actividad.filter((a) => {
    if (!a.ref) return a.por === usuario.nombre
    if (a.ref.tipo === 'documento') return docsVisibles.has(a.ref.id)
    if (a.ref.tipo === 'evaluacion' || a.ref.tipo === 'plan') return propias.has(a.ref.id)
    return a.por === usuario.nombre
  })
  return {
    ...db,
    evaluaciones: db.evaluaciones.filter((e) => propias.has(e.id) || agentes.has(e.agenteId)),
    documentos,
    seguimientos,
    actividad,
  }
}

export function opVisible(db: DB, usuario: Usuario, op: string, payload: any) {
  if (esAdmin(usuario)) return true
  const mio = usuario.analistaId
  if (!mio) return false
  const propia = (id: unknown) => db.evaluaciones.some((e) => e.id === id && e.analistaId === mio)
  if (op === 'evaluacion.guardar' || op === 'evaluacion.feedback') return propia(payload?.id)
  if (op === 'seguimiento.actualizar') return propia(payload?.evaluacionId)
  if (op === 'documento.guardar') return propia(payload?.evaluacionId)
  if (op === 'documento.replica') return propia(db.documentos.find((d) => d.id === payload?.id)?.evaluacionId)
  return false
}

export function verificarEscritura(db: DB, usuario: Usuario, op: string, payload: any) {
  if (esAdmin(usuario)) return
  const mio = usuario.analistaId
  const propia = (id: unknown) => !!mio && db.evaluaciones.some((e) => e.id === id && e.analistaId === mio)
  const negar = (mensaje: string) => {
    throw new ErrorHttp(403, mensaje)
  }

  if (op === 'evaluacion.guardar') {
    const previa = db.evaluaciones.find((e) => e.id === payload?.id)
    if (!mio || payload?.analistaId !== mio || (previa && previa.analistaId !== mio)) negar('Solo puedes registrar o editar tus propias evaluaciones.')
  }
  if (op === 'evaluacion.eliminar' || op === 'evaluacion.feedback') {
    if (!propia(payload?.id)) negar('Esta evaluación pertenece a otro analista.')
  }
  if (op === 'seguimiento.actualizar') {
    if (!propia(payload?.evaluacionId)) negar('Este plan pertenece a otro analista.')
  }
  if (op === 'documento.replica') {
    const doc = db.documentos.find((d) => d.id === payload?.id)
    if (!doc || !propia(doc.evaluacionId)) negar('Esta réplica pertenece a otro analista.')
  }
  if (op === 'documento.guardar' || op === 'documento.eliminar') {
    const previo = db.documentos.find((d) => d.id === payload?.id)
    if (previo && !propia(previo.evaluacionId)) negar('Este documento pertenece a otro analista.')
    if (op === 'documento.guardar') {
      const antes = new Set(previo?.evaluacionesExtra ?? [])
      const nuevas = [payload?.evaluacionId, ...((payload?.evaluacionesExtra ?? []) as string[]).filter((id) => !antes.has(id))]
      if (!nuevas.every(propia)) negar('Solo puedes generar documentos de tus propias evaluaciones.')
    }
  }
}
