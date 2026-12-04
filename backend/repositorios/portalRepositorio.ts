import type { DB } from '../../src/lib/types'
import { consulta, type Cliente } from '../db'

type Lista = 'evaluaciones' | 'documentos' | 'agentes' | 'analistas' | 'actividad'

const LISTAS: { campo: Lista; desc?: boolean }[] = [
  { campo: 'evaluaciones' },
  { campo: 'documentos' },
  { campo: 'agentes' },
  { campo: 'analistas' },
  { campo: 'actividad', desc: true },
]

const GENERALES = ['config', 'catalogo', 'modelo', 'operacionDef', 'operacion', 'fuentes', 'hallazgos', 'seq'] as const
type General = (typeof GENERALES)[number]

interface Meta {
  version: number
  rev: number
  creado: string
  generadoSeed?: string
}

const meta = (db: DB): Meta => ({ version: db.version, rev: db.rev, creado: db.creado, generadoSeed: db.generadoSeed })

export async function hayDatos(): Promise<boolean> {
  const r = await consulta("select 1 from portal_general where clave = 'meta'")
  return (r.rowCount ?? 0) > 0
}

export async function cargar(): Promise<DB> {
  const db: Record<string, unknown> = {}
  const gen = await consulta<{ clave: string; datos: unknown }>('select clave, datos from portal_general')
  for (const fila of gen.rows) db[fila.clave] = fila.datos
  const m = db.meta as Meta
  delete db.meta
  Object.assign(db, m)
  for (const { campo, desc } of LISTAS) {
    const r = await consulta<{ datos: unknown }>(`select datos from ${campo} order by orden ${desc ? 'desc' : 'asc'}`)
    db[campo] = r.rows.map((f) => f.datos)
  }
  const seg = await consulta<{ id: string; datos: unknown }>('select id, datos from seguimientos order by orden')
  db.seguimientos = Object.fromEntries(seg.rows.map((f) => [f.id, f.datos]))
  return db as unknown as DB
}

async function escribirGeneral(c: Cliente, clave: string, datos: unknown) {
  await c.query(
    `insert into portal_general (clave, datos) values ($1, $2)
     on conflict (clave) do update set datos = excluded.datos, actualizado_en = now()`,
    [clave, JSON.stringify(datos)],
  )
}

async function escribirFilas(c: Cliente, tabla: string, filas: { id: string; datos: unknown }[]) {
  for (let i = 0; i < filas.length; i += 500) {
    const lote = filas.slice(i, i + 500)
    const valores: unknown[] = []
    const marcas = lote.map((f, j) => {
      valores.push(f.id, JSON.stringify(f.datos))
      return `($${j * 2 + 1}, $${j * 2 + 2})`
    })
    await c.query(
      `insert into ${tabla} (id, datos) values ${marcas.join(', ')}
       on conflict (id) do update set datos = excluded.datos, actualizado_en = now()`,
      valores,
    )
  }
}

async function borrarFilas(c: Cliente, tabla: string, ids: string[]) {
  if (ids.length) await c.query(`delete from ${tabla} where id = any($1::text[])`, [ids])
}

export async function guardarTodo(c: Cliente, db: DB) {
  await c.query('truncate evaluaciones, documentos, agentes, analistas, actividad, seguimientos, portal_general')
  for (const clave of GENERALES) await escribirGeneral(c, clave, db[clave as General] ?? null)
  await escribirGeneral(c, 'meta', meta(db))
  for (const { campo, desc } of LISTAS) {
    const lista = (db[campo] as { id: string }[]) || []
    const filas = (desc ? [...lista].reverse() : lista).map((x) => ({ id: x.id, datos: x }))
    await escribirFilas(c, campo, filas)
  }
  await escribirFilas(c, 'seguimientos', Object.entries(db.seguimientos || {}).map(([id, datos]) => ({ id, datos })))
}

export async function guardarCambios(c: Cliente, antes: DB, despues: DB) {
  for (const clave of GENERALES) {
    if (antes[clave as General] !== despues[clave as General]) await escribirGeneral(c, clave, despues[clave as General] ?? null)
  }
  await escribirGeneral(c, 'meta', meta(despues))

  for (const { campo, desc } of LISTAS) {
    const a = (antes[campo] as { id: string }[]) || []
    const d = (despues[campo] as { id: string }[]) || []
    if (a === d) continue
    const previos = new Map(a.map((x) => [x.id, x]))
    const cambiados = d.filter((x) => previos.get(x.id) !== x)
    const vigentes = new Set(d.map((x) => x.id))
    await borrarFilas(c, campo, a.filter((x) => !vigentes.has(x.id)).map((x) => x.id))
    const ordenados = desc ? [...cambiados].reverse() : cambiados
    await escribirFilas(c, campo, ordenados.map((x) => ({ id: x.id, datos: x })))
  }

  if (antes.seguimientos !== despues.seguimientos) {
    const a = antes.seguimientos || {}
    const d = despues.seguimientos || {}
    await borrarFilas(c, 'seguimientos', Object.keys(a).filter((k) => !(k in d)))
    await escribirFilas(
      c,
      'seguimientos',
      Object.entries(d)
        .filter(([k, v]) => a[k] !== v)
        .map(([id, datos]) => ({ id, datos })),
    )
  }
}


export async function registrarOperacion(
  c: Cliente,
  o: { rev: number; opId: string; op: string; por: string; usuarioId: string | null; payload: unknown },
) {
  await c.query('insert into operaciones (rev, op_id, op, por, usuario_id, payload) values ($1, $2, $3, $4, $5, $6)', [
    o.rev,
    o.opId,
    o.op,
    o.por,
    o.usuarioId,
    o.payload === undefined ? null : JSON.stringify(o.payload),
  ])
}