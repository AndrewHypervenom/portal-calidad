import { useEffect, useMemo, useState } from 'react'
import { Copy, KeyRound, MessageSquare, Pencil, Plus, Search, ShieldCheck, Trash2, UserCheck, Users } from 'lucide-react'
import { useVista } from '../lib/vista'
import { useSesion } from '../lib/sesion'
import { normalizar } from '../lib/format'
import { NOMBRE_ROL, actualizarUsuario, crearUsuario, eliminarUsuario, listarUsuarios, restablecerClaveDe, type Rol, type UsuarioAdmin } from '../lib/usuarios'
import { avisar, confirmar } from '../components/feedback'
import { Modal } from '../components/Modal'
import { Avatar, Boton, BotonIcono, Cargando, Campo, Entrada, Insignia, Interruptor, Segmentado, Selector, Tarjeta, Vacio, cx } from '../components/ui'

type Edicion = Omit<UsuarioAdmin, 'debeCambiarClave'> & { nuevoAnalista: boolean }
type FiltroRol = 'todos' | Rol
type FiltroEstado = 'activos' | 'inactivos' | 'todos'
type Credenciales = { nombre: string; correo: string; clave: string }

const NUEVO: Edicion = { id: '', nombre: '', correo: '', rol: 'analista', analistaId: null, nuevoAnalista: true, activo: true }
const CREAR = '__nuevo'

export function UsuariosAccesos() {
  const { db } = useVista()
  const { perfil } = useSesion()
  const [lista, setLista] = useState<UsuarioAdmin[] | null>(null)
  const [edicion, setEdicion] = useState<Edicion | null>(null)
  const [clave, setClave] = useState<Credenciales | null>(null)
  const [q, setQ] = useState('')
  const [rol, setRol] = useState<FiltroRol>('todos')
  const [estado, setEstado] = useState<FiltroEstado>('activos')

  const cargar = () =>
    listarUsuarios()
      .then(setLista)
      .catch((err) => avisar({ tipo: 'error', titulo: 'No se pudieron cargar los usuarios', texto: err.message }))

  useEffect(() => {
    cargar()
  }, [])

  const nombreAnalista = (id: string | null) => db.analistas.find((a) => a.id === id)?.nombre

  const visibles = useMemo(() => {
    const t = normalizar(q)
    return (lista ?? []).filter(
      (u) =>
        (rol === 'todos' || u.rol === rol) &&
        (estado === 'todos' || (estado === 'activos') === u.activo) &&
        (!t || normalizar(`${u.nombre} ${u.correo} ${nombreAnalista(u.analistaId) ?? ''}`).includes(t)),
    )
  }, [lista, q, rol, estado, db.analistas])

  async function eliminar(u: UsuarioAdmin) {
    const ok = await confirmar({
      titulo: `Eliminar a ${u.nombre}`,
      texto: `Se borra el usuario ${u.correo} y su firma guardada; el correo queda libre para crearlo de nuevo. Lo que hizo en el portal se conserva con su nombre. No se puede deshacer.`,
      confirmar: 'Eliminar',
      peligro: true,
    })
    if (!ok) return
    try {
      await eliminarUsuario(u.id)
      avisar({ tipo: 'exito', titulo: 'Usuario eliminado', texto: `${u.correo} ya se puede usar de nuevo.` })
      await cargar()
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo eliminar', texto: err instanceof Error ? err.message : String(err) })
    }
  }

  async function restablecer(u: { id: string; nombre: string; correo: string }) {
    const ok = await confirmar({
      titulo: `Restablecer la contraseña de ${u.nombre}`,
      texto: 'Se generará una contraseña temporal y se cerrarán sus sesiones abiertas. Al ingresar deberá crear una nueva.',
      confirmar: 'Restablecer',
      peligro: true,
    })
    if (!ok) return
    try {
      const r = await restablecerClaveDe(u.id)
      setEdicion(null)
      setClave({ nombre: u.nombre, correo: u.correo, clave: r.claveTemporal })
      await cargar()
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo restablecer', texto: err instanceof Error ? err.message : String(err) })
    }
  }

  if (!lista) return <Cargando texto="Cargando usuarios…" />

  const activos = lista.filter((u) => u.activo)
  const resumen = [
    { etiqueta: 'Usuarios activos', valor: activos.length, icono: <Users className="size-4" /> },
    { etiqueta: 'Administradores', valor: activos.filter((u) => u.rol === 'admin').length, icono: <ShieldCheck className="size-4" /> },
    { etiqueta: 'Analistas', valor: activos.filter((u) => u.rol === 'analista').length, icono: <UserCheck className="size-4" /> },
    { etiqueta: 'Con contraseña temporal', valor: activos.filter((u) => u.debeCambiarClave).length, icono: <KeyRound className="size-4" />, alerta: true },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {resumen.map((r) => (
          <Tarjeta key={r.etiqueta} className="flex items-center gap-3 px-4 py-3">
            <span className={cx('flex size-9 items-center justify-center rounded-full', r.alerta && r.valor ? 'bg-warn-soft text-warn-ink' : 'bg-fill text-ink-2')}>{r.icono}</span>
            <span className="min-w-0">
              <span className="block text-[22px] leading-none font-semibold tabular">{r.valor}</span>
              <span className="block truncate text-[12px] text-ink-2">{r.etiqueta}</span>
            </span>
          </Tarjeta>
        ))}
      </div>

      <Tarjeta className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-3">
          <div className="w-full sm:w-[240px]">
            <Entrada prefijo={<Search className="size-4" />} placeholder="Buscar nombre, correo o analista" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Segmentado<FiltroRol>
            tam="sm"
            valor={rol}
            onChange={setRol}
            opciones={[
              { valor: 'todos', etiqueta: 'Todos' },
              { valor: 'admin', etiqueta: 'Administradores' },
              { valor: 'analista', etiqueta: 'Analistas' },
            ]}
          />
          <Selector value={estado} onChange={(e) => setEstado(e.target.value as FiltroEstado)} className="w-[140px]" aria-label="Estado">
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
            <option value="todos">Todos</option>
          </Selector>
          <Boton
            className="ml-auto"
            tam="sm"
            variante="primario"
            icono={<Plus className="size-4" />}
            onClick={() => {
              setClave(null)
              setEdicion({ ...NUEVO })
            }}
          >
            Agregar usuario
          </Boton>
        </div>

        {visibles.length === 0 ? (
          <Vacio icono={<Users />} titulo="No hay usuarios con estos filtros" className="border-t border-line py-10" />
        ) : (
          <div className="desplazable overflow-x-auto">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead>
                <tr className="border-t border-line text-left text-[12px] text-ink-2">
                  <th className="py-2 pr-3 pl-5 font-medium">Usuario</th>
                  <th className="px-3 py-2 font-medium">Rol</th>
                  <th className="px-3 py-2 font-medium">Analista vinculado</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="py-2 pr-5 pl-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((u) => {
                  const yo = u.id === perfil?.id
                  const editar = () => {
                    setClave(null)
                    setEdicion({ id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, analistaId: u.analistaId, nuevoAnalista: false, activo: u.activo })
                  }
                  return (
                    <tr key={u.id} onClick={editar} className={cx('cursor-pointer border-t border-line hover:bg-hover', !u.activo && 'opacity-60')}>
                      <td className="py-2.5 pr-3 pl-5">
                        <div className="flex items-center gap-3">
                          <Avatar nombre={u.nombre} tam={32} />
                          <div className="min-w-0">
                            <div className="truncate font-medium">
                              {u.nombre}
                              {yo && <span className="ml-1.5 text-[12px] font-normal text-ink-3">(tú)</span>}
                            </div>
                            <div className="truncate text-[12px] text-ink-2">{u.correo}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Insignia tono={u.rol === 'admin' ? 'violeta' : 'azul'}>{NOMBRE_ROL[u.rol]}</Insignia>
                      </td>
                      <td className="px-3 py-2.5">
                        {u.analistaId ? (
                          (nombreAnalista(u.analistaId) ?? <span className="text-ink-3">{u.analistaId} (ya no existe)</span>)
                        ) : (
                          <span className="text-ink-3">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {!u.activo ? (
                          <Insignia>Inactivo</Insignia>
                        ) : u.debeCambiarClave ? (
                          <Insignia tono="ambar">Contraseña temporal</Insignia>
                        ) : (
                          <Insignia tono="verde">Activo</Insignia>
                        )}
                      </td>
                      <td className="py-2.5 pr-5 pl-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <BotonIcono tam="sm" etiqueta="Editar" onClick={editar}>
                            <Pencil className="size-4" />
                          </BotonIcono>
                          <BotonIcono tam="sm" etiqueta={yo ? 'Usa Cambiar contraseña en Mi perfil' : 'Restablecer contraseña'} disabled={yo || !u.activo} onClick={() => restablecer(u)}>
                            <KeyRound className="size-4" />
                          </BotonIcono>
                          {!u.activo && !yo && (
                            <BotonIcono tam="sm" etiqueta="Eliminar usuario" onClick={() => void eliminar(u)} className="hover:text-bad-ink">
                              <Trash2 className="size-4" />
                            </BotonIcono>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Tarjeta>

      {edicion && (
        <FormularioUsuario
          inicial={edicion}
          esYo={edicion.id === perfil?.id}
          lista={lista}
          onCerrar={() => setEdicion(null)}
          onRestablecer={restablecer}
          onGuardado={async (cred) => {
            setEdicion(null)
            if (cred) setClave(cred)
            else avisar({ tipo: 'exito', titulo: 'Usuario actualizado' })
            await cargar()
          }}
        />
      )}
      {clave && <ClaveTemporal datos={clave} onCerrar={() => setClave(null)} />}
    </div>
  )
}

function FormularioUsuario({
  inicial,
  esYo,
  lista,
  onCerrar,
  onRestablecer,
  onGuardado,
}: {
  inicial: Edicion
  esYo: boolean
  lista: UsuarioAdmin[]
  onCerrar: () => void
  onRestablecer: (u: { id: string; nombre: string; correo: string }) => void
  onGuardado: (cred: Credenciales | null) => void
}) {
  const { db } = useVista()
  const [edicion, setEdicion] = useState(inicial)
  const [guardando, setGuardando] = useState(false)
  const nombreAnalista = (id: string | null) => db.analistas.find((a) => a.id === id)?.nombre
  const vinculadoA = (analistaId: string) => lista.find((u) => u.analistaId === analistaId && u.id !== edicion.id)?.nombre

  async function guardar() {
    setGuardando(true)
    try {
      const datos = { nombre: edicion.nombre, correo: edicion.correo, rol: edicion.rol, analistaId: edicion.analistaId, nuevoAnalista: edicion.nuevoAnalista, activo: edicion.activo }
      if (edicion.id) {
        await actualizarUsuario(edicion.id, datos)
        onGuardado(null)
      } else {
        const r = await crearUsuario(datos)
        onGuardado({ nombre: edicion.nombre.trim(), correo: edicion.correo.trim().toLowerCase(), clave: r.claveTemporal })
      }
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo guardar', texto: err instanceof Error ? err.message : String(err) })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={edicion.id ? 'Editar usuario' : 'Nuevo usuario'} onCerrar={onCerrar}>
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Nombre completo">
          <Entrada autoFocus value={edicion.nombre} onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })} />
        </Campo>
        <Campo etiqueta="Correo" ayuda="Es con el que la persona ingresa al portal.">
          <Entrada type="email" value={edicion.correo} onChange={(e) => setEdicion({ ...edicion, correo: e.target.value })} />
        </Campo>
        <Campo etiqueta="Rol" ayuda={esYo ? 'No puedes cambiar tu propio rol.' : undefined}>
          <Segmentado<Rol>
            completo
            valor={edicion.rol}
            onChange={(v) => !esYo && setEdicion({ ...edicion, rol: v, ...(v === 'admin' && edicion.nuevoAnalista ? { nuevoAnalista: false, analistaId: null } : {}) })}
            opciones={(Object.keys(NOMBRE_ROL) as Rol[]).map((r) => ({ valor: r, etiqueta: NOMBRE_ROL[r] }))}
          />
        </Campo>
        <Campo
          etiqueta={edicion.rol === 'admin' ? 'Analista de calidad vinculado (opcional)' : 'Analista de calidad vinculado'}
          ayuda={
            edicion.nuevoAnalista
              ? `Se agregará “${edicion.nombre.trim() || 'el nombre de arriba'}” a la lista de analistas.`
              : edicion.rol === 'admin'
                ? 'Solo si esta persona también evalúa llamadas. Si no, déjalo en "Sin vincular".'
                : 'Permite firmar con su firma guardada las evaluaciones que hizo.'
          }
        >
          <Selector
            value={edicion.nuevoAnalista ? CREAR : (edicion.analistaId ?? '')}
            onChange={(e) => setEdicion({ ...edicion, nuevoAnalista: e.target.value === CREAR, analistaId: e.target.value && e.target.value !== CREAR ? e.target.value : null })}
          >
            <option value="">{edicion.rol === 'analista' ? 'Selecciona un analista…' : 'Sin vincular'}</option>
            <option value={CREAR}>+ Crear analista nuevo con este nombre</option>
            {edicion.analistaId && !nombreAnalista(edicion.analistaId) && <option value={edicion.analistaId}>{edicion.analistaId} (ya no existe)</option>}
            {db.analistas
              .filter((a) => a.activo || a.id === edicion.analistaId)
              .map((a) => {
                const otro = vinculadoA(a.id)
                return (
                  <option key={a.id} value={a.id} disabled={!!otro}>
                    {a.nombre}
                    {otro ? ` — vinculado a ${otro}` : ''}
                  </option>
                )
              })}
          </Selector>
        </Campo>
        {edicion.id && !esYo && (
          <div className="flex items-center gap-3 rounded-xl bg-fill px-3 py-2.5">
            <Interruptor etiqueta="Activo" activo={edicion.activo} onChange={(v) => setEdicion({ ...edicion, activo: v })} />
            <span className="text-[13px] text-ink-2">{edicion.activo ? 'Activo: puede ingresar al portal' : 'Inactivo: no puede ingresar'}</span>
          </div>
        )}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        {edicion.id && !esYo && edicion.activo ? (
          <Boton tam="sm" icono={<KeyRound className="size-4" />} onClick={() => onRestablecer(inicial)}>
            Restablecer contraseña
          </Boton>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primario" cargando={guardando} onClick={guardar}>
            {edicion.id ? 'Guardar cambios' : 'Crear usuario'}
          </Boton>
        </div>
      </div>
    </Modal>
  )
}

function mensajeAcceso(datos: Credenciales) {
  const nombre = datos.nombre.trim().split(/\s+/)[0] || datos.nombre
  return [
    `Hola ${nombre}, te comparto tu acceso al Portal de Calidad:`,
    '',
    `Enlace: ${window.location.origin}`,
    `Usuario: ${datos.correo}`,
    `Contraseña temporal: ${datos.clave}`,
    '',
    'Al ingresar, el portal te pedirá crear tu propia contraseña. Esta contraseña temporal deja de servir en cuanto la cambies.',
  ].join('\n')
}

function ClaveTemporal({ datos, onCerrar }: { datos: Credenciales; onCerrar: () => void }) {
  const mensaje = mensajeAcceso(datos)

  async function copiar(texto: string, titulo: string) {
    try {
      await navigator.clipboard.writeText(texto)
      avisar({ tipo: 'exito', titulo })
    } catch {
      avisar({ tipo: 'error', titulo: 'No se pudo copiar', texto: 'Selecciona el texto y cópialo manualmente.' })
    }
  }

  function enviarPorTeams() {
    const url = `https://teams.microsoft.com/l/chat/0/0?users=${encodeURIComponent(datos.correo)}&message=${encodeURIComponent(mensaje)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <Modal titulo={`Acceso de ${datos.nombre}`} onCerrar={onCerrar}>
      <div className="rounded-xl bg-fill px-4 py-3">
        <p className="text-[12px] text-ink-2">Usuario</p>
        <p className="font-medium">{datos.correo}</p>
        <p className="mt-2 text-[12px] text-ink-2">Contraseña temporal</p>
        <p className="font-mono text-[18px] font-semibold tracking-wide select-all">{datos.clave}</p>
      </div>
      <p className="mt-3 text-[13px] text-ink-2">
        <span className="font-medium text-ink">Enviar por Teams</span> abre el chat con {datos.nombre.split(' ')[0]} y el mensaje ya escrito; revísalo y presiona Enviar. Al ingresar se le pedirá crear su propia contraseña. Por seguridad, la contraseña no se volverá a mostrar aquí.
      </p>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Boton onClick={onCerrar}>Listo</Boton>
        <Boton icono={<Copy className="size-4" />} onClick={() => void copiar(mensaje, 'Mensaje copiado')}>
          Copiar mensaje
        </Boton>
        <Boton variante="primario" icono={<MessageSquare className="size-4" />} onClick={enviarPorTeams}>
          Enviar por Teams
        </Boton>
      </div>
    </Modal>
  )
}
