import fs from 'node:fs'
import path from 'node:path'
import type { ServerResponse } from 'node:http'
import { aplicar, crearDbDesdeSeed, migrarDb, type Envelope } from '../../src/shared/reducer.js'
import type { DB } from '../../src/lib/types'
import { RAIZ, config } from '../config'
import { transaccion } from '../db'
import { hoyLocal } from '../http'
import * as repositorio from '../repositorios/portalRepositorio'

const RESPALDOS_A_CONSERVAR = 30
const MASIVAS = new Set(['evaluaciones.importar', 'datos.restaurar'])

export type Operacion = Envelope & { opId: string; por: string; now: string; usuarioId?: string }

export interface MensajeOp {
  rev: number
  opId: string
  op: string
  payload: unknown
  por: string
  now: string
}

let db: DB
const suscriptores = new Set<ServerResponse>()
let fila: Promise<unknown> = Promise.resolve()
let ultimoRespaldo = ''

export function leerSeed() {
  for (const p of [path.join(RAIZ, 'dist', 'seed.json'), path.join(RAIZ, 'public', 'seed.json')]) {
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8'))
  }
  throw new Error('No se encontró seed.json. Ejecuta: npm run extraer')
}

export const estado = () => db

export async function iniciar() {
  if (await repositorio.hayDatos()) {
    const leida = await repositorio.cargar()
    db = migrarDb(leida)
    if (db !== leida) {
      db = { ...db, rev: leida.rev }
      await transaccion((c) => repositorio.guardarTodo(c, db))
    }
  } else {
    db = crearDbDesdeSeed(leerSeed())
    await transaccion((c) => repositorio.guardarTodo(c, db))
    console.log('  [db] Base nueva creada desde seed.json')
  }
}

function respaldoDiario() {
  const hoy = hoyLocal()
  if (hoy === ultimoRespaldo) return
  ultimoRespaldo = hoy
  try {
    const dir = path.join(config.dirDatos, 'respaldos')
    fs.mkdirSync(dir, { recursive: true })
    const destino = path.join(dir, `portal-${hoy}.json`)
    if (!fs.existsSync(destino)) fs.writeFileSync(destino, JSON.stringify(db))
    const lista = fs.readdirSync(dir).filter((f) => /^portal-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort()
    for (const viejo of lista.slice(0, Math.max(0, lista.length - RESPALDOS_A_CONSERVAR))) fs.rmSync(path.join(dir, viejo), { force: true })
  } catch (err) {
    console.error('[respaldo] No se pudo guardar la copia diaria:', err)
  }
}

function difundir(m: MensajeOp) {
  const datos = `event: op\ndata: ${JSON.stringify(m)}\n\n`
  for (const res of suscriptores) res.write(datos)
}

export function ejecutar(op: Operacion): Promise<MensajeOp> {
  const tarea = fila.then(async () => {
    respaldoDiario()
    const antes = db
    const r = aplicar(antes, op, { autoritativo: true })
    const despues = { ...r.db, rev: (antes.rev || 0) + 1 }
    await transaccion(async (c) => {
      if (op.op === 'datos.restaurar') await repositorio.guardarTodo(c, despues)
      else await repositorio.guardarCambios(c, antes, despues)
            await repositorio.registrarOperacion(c, { rev: despues.rev, opId: op.opId, op: op.op, por: op.por, usuarioId: op.usuarioId ?? null, payload: MASIVAS.has(op.op) ? undefined : r.payload })
    })
    db = despues
    const mensaje: MensajeOp = { rev: db.rev, opId: op.opId, op: op.op, payload: r.payload, por: op.por, now: op.now }
    difundir(mensaje)
    return mensaje
  })
  fila = tarea.catch(() => {})
  return tarea
}

export function suscribir(res: ServerResponse) {
  suscriptores.add(res)
  return () => {
    suscriptores.delete(res)
  }
}

export function reiniciarDesdeSeed(): DB {
  return crearDbDesdeSeed(leerSeed())
}