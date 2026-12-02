import pg from 'pg'
import { config } from './config'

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