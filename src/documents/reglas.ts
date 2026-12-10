import type { Documento, Evaluacion, RubroReplica, TipoDoc } from '../lib/types'
import { firmasCompletas, obligatorios } from '../shared/firmantes.js'

export const NOMBRE_DOC: Record<TipoDoc, string> = {
  retro: 'Formato de Retroalimentación',
  carta: 'Carta de compromiso',
  acta: 'Acta administrativa',
}

export const NOMBRE_DOC_CORTO: Record<TipoDoc, string> = { retro: 'Retro', carta: 'Carta', acta: 'Acta' }

// Los firmantes viven en src/shared/firmantes.js (los comparten el servidor y el reductor)
export { FIRMANTES } from '../shared/firmantes.js'
export type { Firmante } from '../shared/firmantes.js'

export interface CampoDoc {
  id: string
  etiqueta: string
  multilinea?: boolean
  ayuda?: string
  opciones?: string[]
  tipo?: 'time'
  delColaborador?: boolean
  siempre?: boolean
}

export const CAMPOS: Record<TipoDoc, CampoDoc[]> = {
  retro: [
    { id: 'agente', etiqueta: 'Nombre del agente' },
    { id: 'auditor', etiqueta: 'Nombre del auditor' },
    { id: 'fechaLlamada', etiqueta: 'Fecha de la llamada' },
    { id: 'fechaEvaluacion', etiqueta: 'Fecha de la evaluación' },
    { id: 'tipoAuditoria', etiqueta: 'Tipo de auditoría' },
    { id: 'centroResultados', etiqueta: 'Centro de resultados' },
    { id: 'caso', etiqueta: 'Caso' },
    { id: 'duracion', etiqueta: 'Duración' },
    { id: 'calificacion', etiqueta: 'Calificación' },
    { id: 'criterios', etiqueta: 'Criterios de la auditoría', multilinea: true },
    { id: 'areas', etiqueta: 'Áreas de oportunidad', multilinea: true },
    { id: 'compromiso', etiqueta: 'Compromiso del agente', multilinea: true, delColaborador: true },
    { id: 'porQue', etiqueta: '¿Por qué se generó este error en el proceso?', multilinea: true, delColaborador: true },
    { id: 'desconocia', etiqueta: '¿Desconocía esta información?', opciones: ['Sí', 'No'], ayuda: 'Si responde “Sí”, la causa raíz sugerida es SABER.', delColaborador: true },
    { id: 'supervisor', etiqueta: 'Supervisor de operaciones' },
    { id: 'supCalidad', etiqueta: 'Supervisor de calidad' },
    { id: 'cc', etiqueta: 'C.C. del colaborador', delColaborador: true, siempre: true },
  ],
  carta: [
    { id: 'fecha', etiqueta: 'Fecha de implementación' },
    { id: 'creadoPor', etiqueta: 'Creado / modificado por' },
    { id: 'asociado', etiqueta: 'Nombre del asociado' },
    { id: 'area', etiqueta: 'Área' },
    { id: 'motivo', etiqueta: 'Incumplimientos relacionados con' },
    { id: 'incumplimientos', etiqueta: 'Incumplimientos identificados', multilinea: true },
    { id: 'compromisos', etiqueta: 'El colaborador se compromete a', multilinea: true },
    { id: 'supervisor', etiqueta: 'Supervisor' },
    { id: 'analista', etiqueta: 'Analista de calidad' },
    { id: 'testigo', etiqueta: 'Testigo' },
  ],
  acta: [
    { id: 'dia', etiqueta: 'Día' },
    { id: 'mes', etiqueta: 'Mes' },
    { id: 'anio', etiqueta: 'Año' },
    { id: 'hora', etiqueta: 'Hora de la reunión', tipo: 'time' },
    { id: 'ciudad', etiqueta: 'Ciudad' },
    { id: 'agente', etiqueta: 'Colaborador' },
    { id: 'puesto', etiqueta: 'Puesto' },
    { id: 'analista', etiqueta: 'Analista de calidad' },
    { id: 'supervisor', etiqueta: 'Supervisor de operaciones' },
    { id: 'motivos', etiqueta: 'Motivos', multilinea: true },
    { id: 'talentoHumano', etiqueta: 'Talento Humano' },
  ],
}

export interface RubroDisputable extends RubroReplica {
  folio: string
  topico: string
}

export function evaluacionesDelDocumento(doc: Documento) {
  return [doc.evaluacionId, ...(doc.evaluacionesExtra ?? [])]
}

export function rubrosDisputables(doc: Documento, evaluaciones: Evaluacion[], items: Record<string, { topico: string }>): RubroDisputable[] {
  const ids = new Set(evaluacionesDelDocumento(doc))
  return evaluaciones
    .filter((e) => ids.has(e.id))
    .flatMap((e) =>
      Object.entries(e.respuestas)
        .filter(([k, r]) => r === 'N' && k in e.pesos)
        .map(([item]) => ({ evaluacionId: e.id, item, folio: e.folio, topico: items[item]?.topico ?? item })),
    )
}

export const MIN_MOTIVO_REPLICA = 10

export const FIRMANTE_QUE_RESPONDE: Partial<Record<TipoDoc, string>> = { retro: 'colaborador' }

const PREFIJO_COMPROMISO = /^\s*me comprometo a\.*\s*/i

function conHallazgo(ev?: Evaluacion) {
  return ev ? Object.entries(ev.respuestas).some(([k, r]) => r === 'N' && k in ev.pesos) : true
}

export function preguntasColaborador(doc: Documento, ev?: Evaluacion): CampoDoc[] {
  if (doc.tipo !== 'retro') return []
  const hallazgo = conHallazgo(ev)
  return CAMPOS.retro.filter((c) => c.delColaborador && (c.siempre || hallazgo))
}

export function normalizarRespuesta(c: CampoDoc, valor: string) {
  const v = (valor ?? '').trim()
  return c.id === 'cc' ? v.replace(/[.\s-]/g, '') : v
}

export function respuestaValida(c: CampoDoc, valor: string) {
  const v = normalizarRespuesta(c, valor)
  if (c.id === 'cc') return /^\d{5,12}$/.test(v)
  if (c.opciones) return c.opciones.includes(v)
  if (c.id === 'compromiso') return !!v.replace(PREFIJO_COMPROMISO, '').trim()
  return !!v
}

export function camposFaltantes(doc: Documento, _ev?: Evaluacion): { id: string; etiqueta: string }[] {
  const c = doc.campos
  const vacio = (k: string) => !(c[k] ?? '').trim()
  const faltan: { id: string; etiqueta: string }[] = []
  const falta = (id: string, etiqueta: string) => faltan.push({ id, etiqueta })
  if (doc.tipo === 'retro') {
    if (vacio('supervisor')) falta('supervisor', 'Supervisor de operaciones')
  } else if (doc.tipo === 'carta') {
    if (vacio('incumplimientos')) falta('incumplimientos', 'Incumplimientos identificados')
    if (vacio('compromisos')) falta('compromisos', 'Compromisos del colaborador')
    if (vacio('supervisor')) falta('supervisor', 'Supervisor')
  } else {
    if (vacio('hora')) falta('hora', 'Hora de la reunión')
    if (vacio('ciudad')) falta('ciudad', 'Ciudad')
    if (vacio('motivos')) falta('motivos', 'Motivos')
    if (vacio('supervisor')) falta('supervisor', 'Supervisor de operaciones')
  }
  return faltan
}

export function estadoFirmas(doc: Documento): { firmadas: number; total: number; completo: boolean } {
  const requeridos = obligatorios(doc.tipo)
  const firmadas = requeridos.filter((f) => doc.firmas?.[f.id]).length
  return { firmadas, total: requeridos.length, completo: firmasCompletas(doc.tipo, doc.firmas) }
}