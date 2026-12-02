import { config, exigirBaseDeDatos } from './config'
import { consulta, pool } from './db'

exigirBaseDeDatos()

try {
  const r = await consulta<{ base: string; usuario: string; version: string }>(
    'select current_database() as base, current_user as usuario, version() as version',
  )
  const { base, usuario, version } = r.rows[0]
  console.log('\n  Conexión correcta')
  console.log(`  Base:     ${base}`)
  console.log(`  Usuario:  ${usuario}`)
  console.log(`  Servidor: ${version.split(',')[0]}`)
  console.log(`  SSL:      ${config.ssl ? 'sí' : 'no'}\n`)
} catch (err: any) {
  console.error('\n  No se pudo conectar:', err?.message || err)
  if (err?.code === '28P01') console.error('  → La contraseña del usuario no es correcta.')
  if (err?.code === '3D000') console.error('  → La base de datos no existe. Créala en pgAdmin.')
  if (err?.code === 'ECONNREFUSED') console.error('  → PostgreSQL no está encendido o no escucha en ese puerto.')
  console.error()
  process.exitCode = 1
} finally {
  await pool.end()
}