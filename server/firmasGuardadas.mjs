import fs from 'node:fs'
import path from 'node:path'

const MAX_IMG = 600_000

export function crearFirmasGuardadas(dirDatos) {
  const archivo = path.join(dirDatos, 'firmas-guardadas.json')
  let firmas = fs.existsSync(archivo) ? JSON.parse(fs.readFileSync(archivo, 'utf8')) : {}
  const escribir = () => fs.writeFileSync(archivo, JSON.stringify(firmas))

  return {
    obtener(usuarioId) {
      return firmas[usuarioId] ?? null
    },

    guardar(usuarioId, img) {
      if (typeof img !== 'string' || !img.startsWith('data:image/png;base64,')) return 'La firma debe ser una imagen PNG.'
      if (img.length > MAX_IMG) return 'La imagen de la firma es demasiado grande.'
      firmas = { ...firmas, [usuarioId]: { img, actualizadoEn: new Date().toISOString() } }
      escribir()
      return null
    },

    borrar(usuarioId) {
      const { [usuarioId]: _, ...resto } = firmas
      firmas = resto
      escribir()
    },
  }
}