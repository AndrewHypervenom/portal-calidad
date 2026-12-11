import fs from 'node:fs'
import path from 'node:path'
import { migrarDb } from '../../src/shared/reducer.js'
import type { DB } from '../../src/lib/types'
import { config, exigirBaseDeDatos } from '../config'
import { migrarEsquema, pool, transaccion } from '../db'
import { guardarTodo, hayDatos } from '../repositorios/portalRepositorio'

const forzar = process.argv.includes('--forzar')

exigirBaseDeDatos()
try {
  await migrarEsquema()
  const archivo = path.join(config.dirDatos, 'portal.json')
  if (!fs.existsSync(archivo)) throw new Error(`No se encontró ${archivo}`)
  if ((await hayDatos()) && !forzar) throw new Error('La base ya tiene datos del portal. Para reemplazarlos agrega --forzar')
  const db = migrarDb(JSON.parse(fs.readFileSync(archivo, 'utf8')) as DB)
  await transaccion((c) => guardarTodo(c, db))
  console.log(`\n  Portal migrado a PostgreSQL: ${db.evaluaciones.length} evaluaciones, ${db.documentos.length} documentos, ${db.actividad.length} registros de bitácora`)
  console.log('  datos/portal.json queda como estaba (sirve de respaldo).\n')
} catch (err) {
  console.error(`\n  ${err instanceof Error ? err.message : err}\n`)
  process.exitCode = 1
} finally {
  await pool.end()
}