import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { consulta, transaccion } from '../db'

const VIGENCIA_HORAS = 48
const ES_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ACTIVO = 'usado_en is null and revocado_en is null and vence_en > now()'

export type EstadoEnlace = 'activo' | 'firmado' | 'revocado' | 'vencido'

export interface Enlace {
  id: string
  documentoId: string
  firmante: string
  creadoPor: string
  creadoEn: string
  venceEn: string
  usadoEn: string | null
  revocadoEn: string | null
}

const huella = (token: string) => createHash('sha256').update(token).digest('hex')
const iso = (v: Date | null) => (v ? v.toISOString() : null)

function aEnlace(f: any): Enlace {
  return {
    id: f.id,
    documentoId: f.documento_id,
    firmante: f.firmante,
    creadoPor: f.creado_por,
    creadoEn: iso(f.creado_en)!,
    venceEn: iso(f.vence_en)!,
    usadoEn: iso(f.usado_en),
    revocadoEn: iso(f.revocado_en),
  }
}

export function estado(e: Enlace): EstadoEnlace {
  if (e.usadoEn) return 'firmado'
  if (e.revocadoEn) return 'revocado'
  if (Date.parse(e.venceEn) < Date.now()) return 'vencido'
  return 'activo'
}

const publico = (e: Enlace) => ({ ...e, estado: estado(e) })

export async function crear(d: { documentoId: string; firmante: string; por: string; porId?: string | null }) {
  const token = randomBytes(32).toString('base64url')
  const enlace = await transaccion(async (c) => {
    await c.query(`update enlaces_firma set revocado_en = now() where documento_id = $1 and firmante = $2 and ${ACTIVO}`, [d.documentoId, d.firmante])
    const r = await c.query(
      `insert into enlaces_firma (id, token_hash, documento_id, firmante, creado_por, creado_por_id, vence_en)
       values ($1, $2, $3, $4, $5, $6, now() + make_interval(hours => $7))
       returning *`,
      [randomUUID(), huella(token), d.documentoId, d.firmante, d.por, d.porId ?? null, VIGENCIA_HORAS],
    )
    return aEnlace(r.rows[0])
  })
  return { token, enlace: publico(enlace) }
}

export async function listar(documentoId: string) {
  const r = await consulta('select * from enlaces_firma where documento_id = $1 order by creado_en desc', [documentoId])
  return r.rows.map((f) => publico(aEnlace(f)))
}

export async function documentoDe(id: string): Promise<string | null> {
  if (!ES_UUID.test(id)) return null
  const r = await consulta<{ documento_id: string }>('select documento_id from enlaces_firma where id = $1', [id])
  return r.rows[0]?.documento_id ?? null
}

export async function revocar(id: string) {
  if (!ES_UUID.test(id)) return false
  const r = await consulta(`update enlaces_firma set revocado_en = now() where id = $1 and ${ACTIVO}`, [id])
  return (r.rowCount ?? 0) > 0
}

export async function buscar(token: string) {
  const r = await consulta('select * from enlaces_firma where token_hash = $1', [huella(token)])
  return r.rows[0] ? aEnlace(r.rows[0]) : null
}

export async function marcarUsado(e: Enlace, extra: { ip: string; dispositivo: string }) {
  const r = await consulta(`update enlaces_firma set usado_en = now(), ip = $2, dispositivo = $3 where id = $1 and usado_en is null`, [e.id, extra.ip, extra.dispositivo])
  return (r.rowCount ?? 0) > 0
}