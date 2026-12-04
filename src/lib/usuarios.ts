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