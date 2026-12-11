import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const N = 16384
const LARGO = 64
export const MIN_CLAVE = 8

function derivar(clave: string, sal: Buffer, n = N): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(clave.normalize('NFC'), sal, LARGO, { N: n, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, llave) => (err ? reject(err) : resolve(llave))),
  )
}

export async function cifrar(clave: string): Promise<string> {
  const sal = randomBytes(16)
  const llave = await derivar(clave, sal)
  return `scrypt$${N}$${sal.toString('base64')}$${llave.toString('base64')}`
}

export async function coincide(clave: string, guardada: string): Promise<boolean> {
  const [alg, n, sal, llave] = guardada.split('$')
  if (alg !== 'scrypt' || !sal || !llave) return false
  const esperada = Buffer.from(llave, 'base64')
  const calculada = await derivar(clave, Buffer.from(sal, 'base64'), Number(n))
  return calculada.length === esperada.length && timingSafeEqual(calculada, esperada)
}

export function temporal(): string {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const t = Array.from(randomBytes(12), (b) => letras[b % letras.length]).join('')
  return `${t.slice(0, 4)}-${t.slice(4, 8)}-${t.slice(8, 12)}`
}

export function validarNueva(clave: string): string | null {
  if (clave.length < MIN_CLAVE) return `La contraseña debe tener al menos ${MIN_CLAVE} caracteres.`
  if (clave.length > 200) return 'La contraseña es demasiado larga.'
  return null
}