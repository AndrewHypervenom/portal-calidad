export type Rol = 'admin' | 'analista'

export const NOMBRE_ROL: Record<Rol, string> = {
  admin: 'Administrador',
  analista: 'Analista de calidad',
}

export interface Perfil {
  id: string
  nombre: string
  correo: string
  rol: Rol
  analista_id: string | null
  activo: boolean
  debeCambiarClave: boolean
}

export interface UsuarioAdmin {
  id: string
  nombre: string
  correo: string
  rol: Rol
  analistaId: string | null
  activo: boolean
  debeCambiarClave: boolean
}

export interface DatosUsuario {
  nombre: string
  correo: string
  rol: Rol
  analistaId: string | null
  nuevoAnalista?: boolean
  activo?: boolean
}

async function api<T>(ruta: string, metodo = 'GET', cuerpo?: unknown): Promise<T> {
  const r = await fetch(ruta, {
    method: metodo,
    headers: cuerpo ? { 'Content-Type': 'application/json' } : undefined,
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  const datos = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(datos.error || 'No se pudo completar la acción')
  return datos as T
}

export const listarUsuarios = () => api<UsuarioAdmin[]>('/api/usuarios')
export const crearUsuario = (d: DatosUsuario) => api<{ id: string; claveTemporal: string }>('/api/usuarios', 'POST', d)
export const actualizarUsuario = (id: string, d: DatosUsuario) => api<{ ok: true }>(`/api/usuarios/${id}`, 'PATCH', d)
export const eliminarUsuario = (id: string) => api<{ ok: true }>(`/api/usuarios/${id}`, 'DELETE')
export const restablecerClaveDe = (id: string) => api<{ claveTemporal: string }>(`/api/usuarios/${id}/restablecer`, 'POST')
