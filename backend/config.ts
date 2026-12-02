import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function leerEnv(): Record<string, string> {
  const archivo = path.join(RAIZ, '.env')
  if (!fs.existsSync(archivo)) return {}
  const vars: Record<string, string> = {}
  for (const linea of fs.readFileSync(archivo, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i.exec(linea)
    if (m) vars[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
  return vars
}

const env = { ...leerEnv(), ...process.env } as Record<string, string | undefined>

export const config = {
  databaseUrl: env.DATABASE_URL || '',
  ssl: (env.DATABASE_SSL || 'no').toLowerCase() === 'si',
}

export function exigirBaseDeDatos() {
  if (!config.databaseUrl) {
    console.error('\n  Falta DATABASE_URL en el archivo .env')
    console.error('  Ejemplo: DATABASE_URL=postgresql://postgres:TU_CLAVE@localhost:5432/portal_dev\n')
    process.exit(1)
  }
}