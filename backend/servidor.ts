import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { api } from './api'
import { config, exigirBaseDeDatos } from './config'
import { migrarEsquema, pool } from './db'
import { iniciar } from './servicios/portalServicio'

const DIST = config.dirDist
const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.txt': 'text/plain; charset=utf-8',
}

const NO_PUBLICOS = new Set(['/seed.json'])

const SEGURIDAD = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
}

function responder(res: http.ServerResponse, status: number) {
  res.writeHead(status, SEGURIDAD)
  res.end()
}

function servirArchivo(res: http.ServerResponse, archivo: string, cacheLarga: boolean) {
  res.writeHead(200, {
    'Content-Type': TIPOS[path.extname(archivo).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': cacheLarga ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...SEGURIDAD,
  })
  fs.createReadStream(archivo).pipe(res)
}

async function arrancar() {
  exigirBaseDeDatos()
  if (!config.soloApi && !fs.existsSync(path.join(DIST, 'index.html'))) {
    console.error('No existe dist/. Compila primero con:  npm run build')
    process.exit(1)
  }

  try {
    await migrarEsquema()
    await iniciar()
  } catch (err: any) {
    console.error('\n  No se pudo conectar con la base de datos:', err?.message || err)
    console.error('  Revisa DATABASE_URL y DATABASE_SSL en el archivo .env\n')
    process.exit(1)
  }

  const servidor = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://localhost')
    if (url.pathname.startsWith('/api/')) return void api(req, res)
    if (config.soloApi) return responder(res, 404)
    let ruta: string
    try {
      ruta = decodeURIComponent(url.pathname)
    } catch {
      return responder(res, 400)
    }
    if (NO_PUBLICOS.has(ruta.toLowerCase())) return responder(res, 404)
    const destino = path.normalize(path.join(DIST, ruta))
    if (destino !== DIST && !destino.startsWith(DIST + path.sep)) return responder(res, 403)
    if (ruta !== '/' && fs.existsSync(destino) && fs.statSync(destino).isFile()) return servirArchivo(res, destino, ruta.startsWith('/assets/'))
    servirArchivo(res, path.join(DIST, 'index.html'), false)
  })

  const host = config.red ? '0.0.0.0' : '127.0.0.1'
  servidor.listen(config.puerto, host, () => {
    if (config.soloApi) {
      console.log(`  API del portal en http://127.0.0.1:${config.puerto}/api`)
      return
    }
    console.log('\n  Portal de Calidad · Positivo S+')
    console.log(`  ➜  Este equipo:   http://localhost:${config.puerto}`)
    if (config.red) {
      for (const lista of Object.values(os.networkInterfaces())) {
        for (const i of lista || []) if (i.family === 'IPv4' && !i.internal) console.log(`  ➜  Red local:     http://${i.address}:${config.puerto}`)
      }
    } else {
      console.log('     (para compartir en la red local usa:  npm run start:red)')
    }
    console.log('  Datos en PostgreSQL\n')
  })

  const cerrar = () => {
    servidor.close()
    void pool.end().finally(() => process.exit(0))
  }
  process.on('SIGINT', cerrar)
  process.on('SIGTERM', cerrar)
}

void arrancar()