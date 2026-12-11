import fs from 'node:fs'
import path from 'node:path'
import pg from 'pg'
import { RAIZ, config } from './config'

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  ssl: config.ssl ? { rejectUnauthorized: false } : false,
  max: 5,
})

pool.on('error', (err) => console.error('[db] Error en una conexión inactiva:', err.message))

export type Cliente = pg.PoolClient

export async function consulta<T extends pg.QueryResultRow = any>(sql: string, params: unknown[] = []) {
  return pool.query<T>(sql, params)
}

export async function transaccion<T>(fn: (c: Cliente) => Promise<T>): Promise<T> {
  const c = await pool.connect()
  try {
    await c.query('begin')
    const r = await fn(c)
    await c.query('commit')
    return r
  } catch (err) {
    await c.query('rollback').catch(() => {})
    throw err
  } finally {
    c.release()
  }
}

export async function migrarEsquema() {
  const dir = path.join(RAIZ, 'backend', 'sql')
  await consulta(`create table if not exists esquema_migraciones (
    archivo text primary key,
    aplicado_en timestamptz not null default now()
  )`)
  const hechos = new Set((await consulta<{ archivo: string }>('select archivo from esquema_migraciones')).rows.map((r) => r.archivo))
  const archivos = fs.readdirSync(dir).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()
  for (const archivo of archivos) {
    if (hechos.has(archivo)) continue
    const sql = fs.readFileSync(path.join(dir, archivo), 'utf8')
    await transaccion(async (c) => {
      await c.query(sql)
      await c.query('insert into esquema_migraciones (archivo) values ($1)', [archivo])
    })
    console.log(`  [db] Esquema actualizado: ${archivo}`)
  }
}