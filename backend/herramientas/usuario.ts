import { exigirBaseDeDatos } from '../config'
import { migrarEsquema, pool } from '../db'
import * as usuarios from '../repositorios/usuariosRepositorio'
import { crearUsuario, restablecerClave } from '../servicios/authServicio'

const args = process.argv.slice(2)
const valor = (nombre: string) => {
  const i = args.indexOf(`--${nombre}`)
  return i >= 0 ? args[i + 1] : undefined
}

exigirBaseDeDatos()
try {
  await migrarEsquema()
  const correoRestablecer = valor('restablecer')
  if (correoRestablecer) {
    const u = await usuarios.porCorreo(correoRestablecer)
    if (!u) throw new Error(`No existe un usuario con el correo ${correoRestablecer}`)
    const clave = await restablecerClave(u.id)
    console.log(`\n  Contraseña de ${u.nombre} restablecida.`)
    console.log(`  Contraseña temporal: ${clave}   (se pide cambiarla al entrar)\n`)
  } else {
    const nombre = valor('nombre')
    const correo = valor('correo')
    const rol = valor('rol') === 'analista' ? 'analista' : 'admin'
    if (!nombre || !correo) throw new Error('Uso: npm run usuario -- --nombre "Nombre Apellido" --correo correo@empresa.com --rol admin|analista [--analista id]')
    if (await usuarios.porCorreo(correo)) throw new Error(`Ya existe un usuario con el correo ${correo}`)
    const { claveTemporal } = await crearUsuario({ nombre, correo, rol, analistaId: valor('analista') ?? null })
    console.log(`\n  Usuario creado: ${nombre} · ${correo} · ${rol === 'admin' ? 'Administrador' : 'Analista de calidad'}`)
    console.log(`  Contraseña temporal: ${claveTemporal}   (se pide cambiarla al entrar)\n`)
  }
} catch (err) {
  console.error(`\n  ${err instanceof Error ? err.message : err}\n`)
  process.exitCode = 1
} finally {
  await pool.end()
}