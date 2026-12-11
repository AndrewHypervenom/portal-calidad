import { randomUUID } from 'node:crypto'
import { consulta } from '../db'
import type { Usuario } from '../rutas/tipos'

const COLUMNAS = 'u.id, u.nombre, u.correo, u.rol, u.analista_id, u.activo, u.debe_cambiar_clave'

function aUsuario(f: any): Usuario {
  return {
    id: f.id,
    nombre: f.nombre,
    correo: f.correo,
    rol: f.rol,
    analistaId: f.analista_id ?? null,
    activo: f.activo,
    debeCambiarClave: f.debe_cambiar_clave,
  }
}

export async function porCorreo(correo: string): Promise<(Usuario & { claveHash: string }) | null> {
  const r = await consulta(`select ${COLUMNAS}, u.clave_hash from usuarios u where lower(u.correo) = lower($1)`, [correo])
  return r.rows[0] ? { ...aUsuario(r.rows[0]), claveHash: r.rows[0].clave_hash } : null
}

export async function porId(id: string): Promise<(Usuario & { claveHash: string }) | null> {
  const r = await consulta(`select ${COLUMNAS}, u.clave_hash from usuarios u where u.id = $1`, [id])
  return r.rows[0] ? { ...aUsuario(r.rows[0]), claveHash: r.rows[0].clave_hash } : null
}

export async function crear(d: { nombre: string; correo: string; rol: Usuario['rol']; analistaId: string | null; claveHash: string }) {
  const id = randomUUID()
  await consulta(
    `insert into usuarios (id, nombre, correo, rol, analista_id, clave_hash, debe_cambiar_clave)
     values ($1, $2, $3, $4, $5, $6, true)`,
    [id, d.nombre, d.correo.toLowerCase(), d.rol, d.analistaId, d.claveHash],
  )
  return id
}

export async function cambiarClave(id: string, claveHash: string, debeCambiar: boolean) {
  await consulta('update usuarios set clave_hash = $2, debe_cambiar_clave = $3, actualizado_en = now() where id = $1', [id, claveHash, debeCambiar])
}

export async function crearSesion(d: { tokenHash: string; usuarioId: string; horas: number; ip: string; dispositivo: string }) {
  await consulta(
    `insert into sesiones (token_hash, usuario_id, vence_en, ip, dispositivo)
     values ($1, $2, now() + make_interval(hours => $3), $4, $5)`,
    [d.tokenHash, d.usuarioId, d.horas, d.ip, d.dispositivo],
  )
}

export async function usarSesion(tokenHash: string, inactividadMin: number): Promise<Usuario | null> {
  const r = await consulta(
    `update sesiones s set ultimo_uso = now()
       from usuarios u
      where s.token_hash = $1 and u.id = s.usuario_id and u.activo
        and s.vence_en > now() and s.ultimo_uso > now() - make_interval(mins => $2)
      returning ${COLUMNAS}`,
    [tokenHash, inactividadMin],
  )
  return r.rows[0] ? aUsuario(r.rows[0]) : null
}

export async function borrarSesion(tokenHash: string) {
  await consulta('delete from sesiones where token_hash = $1', [tokenHash])
}

export async function borrarSesionesDe(usuarioId: string, exceptoTokenHash = '') {
  await consulta('delete from sesiones where usuario_id = $1 and token_hash <> $2', [usuarioId, exceptoTokenHash])
}

export async function limpiarSesionesVencidas(inactividadMin: number) {
  await consulta('delete from sesiones where vence_en < now() or ultimo_uso < now() - make_interval(mins => $1)', [inactividadMin])
}

export async function listar(): Promise<Usuario[]> {
  const r = await consulta(`select ${COLUMNAS} from usuarios u order by u.activo desc, lower(u.nombre)`)
  return r.rows.map(aUsuario)
}

export async function actualizar(id: string, d: { nombre: string; correo: string; rol: Usuario['rol']; analistaId: string | null; activo: boolean }) {
  await consulta('update usuarios set nombre = $2, correo = $3, rol = $4, analista_id = $5, activo = $6, actualizado_en = now() where id = $1', [id, d.nombre, d.correo, d.rol, d.analistaId, d.activo])
}

export async function eliminar(id: string) {
  const r = await consulta('delete from usuarios where id = $1 and not activo', [id])
  return (r.rowCount ?? 0) > 0
}

export async function contarAdminsActivos() {
  const r = await consulta<{ n: number }>(`select count(*)::int as n from usuarios where rol = 'admin' and activo`)
  return r.rows[0].n
}

export async function usuarioDeAnalista(analistaId: string, exceptoId = '00000000-0000-0000-0000-000000000000') {
  const r = await consulta<{ nombre: string }>('select nombre from usuarios where analista_id = $1 and id <> $2 limit 1', [analistaId, exceptoId])
  return r.rows[0]?.nombre ?? null
}
