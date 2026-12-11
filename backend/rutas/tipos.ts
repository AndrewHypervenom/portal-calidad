import type { IncomingMessage, ServerResponse } from 'node:http'

export interface Usuario {
  id: string
  nombre: string
  correo: string
  rol: 'admin' | 'analista'
  analistaId: string | null
  activo: boolean
  debeCambiarClave: boolean
}

export interface Contexto {
  req: IncomingMessage
  res: ServerResponse
  url: URL
  usuario: Usuario
  token: string
}

export type Manejador<C = Contexto> = (ctx: C) => Promise<boolean>