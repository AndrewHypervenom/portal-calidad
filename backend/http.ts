import type { IncomingMessage, ServerResponse } from 'node:http'

const MAX_CUERPO = 60 * 1024 * 1024

export class ErrorHttp extends Error {
  constructor(
    public status: number,
    mensaje: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(mensaje)
  }
}

export function json(res: ServerResponse, status: number, cuerpo: unknown, cabeceras: Record<string, string> = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabeceras })
  res.end(JSON.stringify(cuerpo))
}

export function leerCuerpo(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let total = 0
    const partes: Buffer[] = []
    req.on('data', (c: Buffer) => {
      total += c.length
      if (total > MAX_CUERPO) {
        reject(new ErrorHttp(413, 'El cuerpo de la solicitud es demasiado grande'))
        req.destroy()
      } else partes.push(c)
    })
    req.on('end', () => {
      const texto = Buffer.concat(partes).toString('utf8')
      try {
        resolve(texto ? JSON.parse(texto) : {})
      } catch {
        reject(new ErrorHttp(400, 'La solicitud no tiene un JSON válido'))
      }
    })
    req.on('error', reject)
  })
}

export function ipDe(req: IncomingMessage): string {
  return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')
    .split(',')[0]
    .trim()
}

export function hoyLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}


const COOKIE = 'pc_sesion'

export function tokenDe(req: IncomingMessage): string {
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(String(req.headers.cookie || ''))
  return m ? decodeURIComponent(m[1]) : ''
}

function esHttps(req: IncomingMessage) {
  return String(req.headers['x-forwarded-proto'] || '').startsWith('https') || (req.socket as { encrypted?: boolean }).encrypted === true
}

export function cookieSesion(req: IncomingMessage, token: string): string {
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/api; HttpOnly; SameSite=Strict${esHttps(req) ? '; Secure' : ''}`
}

export function cookieBorrada(req: IncomingMessage): string {
  return `${COOKIE}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0${esHttps(req) ? '; Secure' : ''}`
}

export function origenPermitido(req: IncomingMessage): boolean {
  if (req.method === 'GET' || req.method === 'HEAD') return true
  const origen = req.headers.origin
  if (!origen) return true
  try {
    const host = new URL(origen).host
    const reenviado = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim()
    return host === req.headers.host || (!!reenviado && host === reenviado)
  } catch {
    return false
  }
}