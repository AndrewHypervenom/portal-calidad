import { config } from '../config'
import { crearFirmas } from '../../server/firmas.mjs'
import { crearFirmasGuardadas } from '../../server/firmasGuardadas.mjs'

export const enlaces = crearFirmas(config.dirDatos)
export const firmasGuardadas = crearFirmasGuardadas(config.dirDatos)