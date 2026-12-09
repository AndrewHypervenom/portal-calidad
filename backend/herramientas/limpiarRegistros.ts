import fs from 'node:fs'
import path from 'node:path'
import type { DB } from '../../src/lib/types'
import { calcularKpis } from '../../src/lib/kpis'
import { derivarPlanes } from '../../src/lib/plans'
import { hoyLocal } from '../http'
import { config, exigirBaseDeDatos } from '../config'
import { migrarEsquema, pool, transaccion } from '../db'
import { cargar, guardarTodo, hayDatos } from '../repositorios/portalRepositorio'

const confirmar = process.argv.includes('--confirmar')
const recuperarKpis = process.argv.includes('--recuperar-kpis')
const SEQ_INICIAL = { INB: 0, MON: 0, RET: 0, CAR: 0, ACT: 0 }

const PUERTO_DEV = 4174

async function servidorEncendido() {
  try {
    await fetch(`http://127.0.0.1:${PUERTO_DEV}/api/salud`, { signal: AbortSignal.timeout(1500) })
    return true
  } catch {
    return false
  }
}

const KPIS_DE_EVALUACIONES = new Set(['metaAuditorias', 'cobertura', 'feedbackOportuno', 'reincidencia', 'planesATiempo', 'calidadPromedio', 'erroresCriticos'])

function congelarKpis(db: DB) {
  const hoy = hoyLocal()
  const mesActual = hoy.slice(0, 7)
  const meses = [...new Set(db.evaluaciones.map((e) => e.fechaEvaluacion.slice(0, 7)))].filter((m) => m < mesActual).sort()
  const derivados = derivarPlanes(db, hoy)
  const kpisManual = { ...db.operacion.kpisManual }
  const resumen: string[] = []
  for (const mes of meses) {
    const fijos = { ...(kpisManual[mes] ?? {}) }
    let n = 0
    for (const r of calcularKpis(db, mes, derivados, hoy)) {
      if (!KPIS_DE_EVALUACIONES.has(r.def.id) || r.fuente !== 'auto' || r.valor === null) continue
      fijos[r.def.id] = r.valor
      n++
    }
    kpisManual[mes] = fijos
    resumen.push(`${mes} (${n})`)
  }
  return { kpisManual, resumen }
}

function contarDocumentos(db: DB) {
  const conteo: Record<string, number> = {}
  for (const d of db.documentos) conteo[d.tipo] = (conteo[d.tipo] ?? 0) + 1
  return Object.entries(conteo).map(([tipo, n]) => `${n} ${tipo}`).join(', ') || 'ninguno'
}

function ultimoRespaldoDeLimpieza() {
  const dir = path.join(config.dirDatos, 'respaldos')
  const lista = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.startsWith('antes-de-limpiar-') && f.endsWith('.json')).sort() : []
  if (!lista.length) throw new Error('No hay respaldos antes-de-limpiar en datos/respaldos.')
  return path.join(dir, lista[lista.length - 1])
}

async function recuperar() {
  if (await servidorEncendido()) throw new Error(`npm run dev de app-portal-calidad está encendido (puerto ${PUERTO_DEV}). Detenlo y vuelve a ejecutar.`)
  const archivo = ultimoRespaldoDeLimpieza()
  const { kpisManual: delRespaldo, resumen } = congelarKpis(JSON.parse(fs.readFileSync(archivo, 'utf8')) as DB)
  const db = await cargar()
  const kpisManual = { ...db.operacion.kpisManual }
  for (const [mes, valores] of Object.entries(delRespaldo)) kpisManual[mes] = { ...valores, ...(kpisManual[mes] ?? {}) }
  await transaccion((c) => guardarTodo(c, { ...db, rev: (db.rev || 0) + 1, operacion: { ...db.operacion, kpisManual } }))
  console.log(`\n  KPI recuperados desde ${path.basename(archivo)}: ${resumen.join(', ') || 'ninguno'}`)
  console.log('  Ya puedes iniciar npm run dev.\n')
}

async function limpiar() {
  if (!(await hayDatos())) throw new Error('La base no tiene datos del portal.')
  const db = await cargar()
  const { kpisManual, resumen } = congelarKpis(db)

  console.log('\n  Se eliminará:')
  console.log(`    Evaluaciones ............ ${db.evaluaciones.length}`)
  console.log(`    Planes (seguimientos) ... ${Object.keys(db.seguimientos ?? {}).length}`)
  console.log(`    Documentos .............. ${db.documentos.length} (${contarDocumentos(db)})`)
  console.log(`    Bitácora ................ ${db.actividad.length}`)
  console.log('    Enlaces de firma ........ todos')
  console.log('    Numeración .............. vuelve a empezar (INB-00001, RET-0001, ACT-0001, …)')
  console.log('\n  Se conserva:')
  console.log(`    Ejecutivos .............. ${db.agentes.length}`)
  console.log(`    Analistas ............... ${db.analistas.length}`)
  console.log('    Configuración, catálogo, modelo de calificación, parámetros y valores del Excel')
  console.log('    KPI del área: definiciones, metas y valores capturados')
  console.log(`    Resultados de KPI de meses pasados (quedan fijos): ${resumen.join(', ') || 'ninguno'}`)
  console.log(`    Registros de operación .. ${db.operacion.tiempos?.length ?? 0} tiempos, ${db.operacion.bases?.length ?? 0} bases, ${db.operacion.calibraciones?.length ?? 0} calibraciones`)
  console.log('    Usuarios y firmas guardadas')

  if (!confirmar) {
    console.log('\n  Esto fue solo una vista previa. Para aplicarlo ejecuta: npm run limpiar:registros -- --confirmar\n')
  } else {
    if (await servidorEncendido()) throw new Error(`npm run dev de app-portal-calidad está encendido (puerto ${PUERTO_DEV}). Detenlo y vuelve a ejecutar.`)
    const dir = path.join(config.dirDatos, 'respaldos')
    fs.mkdirSync(dir, { recursive: true })
    const respaldo = path.join(dir, `antes-de-limpiar-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
    fs.writeFileSync(respaldo, JSON.stringify(db))
    const limpia: DB = {
      ...db,
      rev: (db.rev || 0) + 1,
      evaluaciones: [],
      seguimientos: {},
      documentos: [],
      actividad: [],
      seq: { ...SEQ_INICIAL },
      operacion: { ...db.operacion, kpisManual },
    }
    await transaccion(async (c) => {
      await guardarTodo(c, limpia)
      await c.query('delete from enlaces_firma')
    })
    console.log(`\n  Listo. Respaldo previo en: ${respaldo}`)
    console.log('  Ya puedes iniciar npm run dev.\n')
  }
}

exigirBaseDeDatos()
try {
  await migrarEsquema()
  if (recuperarKpis) await recuperar()
  else await limpiar()
} catch (err) {
  console.error(`\n  ${err instanceof Error ? err.message : err}\n`)
  process.exitCode = 1
} finally {
  await pool.end()
}
