import { consulta } from '../db'

const MAX_IMG = 600_000

export async function obtener(usuarioId: string) {
  const r = await consulta('select img, actualizado_en from firmas_guardadas where usuario_id = $1', [usuarioId])
  const f = r.rows[0]
  return f ? { img: f.img as string, actualizadoEn: (f.actualizado_en as Date).toISOString() } : null
}

export async function guardar(usuarioId: string, img: unknown) {
  if (typeof img !== 'string' || !img.startsWith('data:image/png;base64,')) return 'La firma debe ser una imagen PNG.'
  if (img.length > MAX_IMG) return 'La imagen de la firma es demasiado grande.'
  await consulta(
    `insert into firmas_guardadas (usuario_id, img) values ($1, $2)
     on conflict (usuario_id) do update set img = excluded.img, actualizado_en = now()`,
    [usuarioId, img],
  )
  return null
}

export async function borrar(usuarioId: string) {
  await consulta('delete from firmas_guardadas where usuario_id = $1', [usuarioId])
}