import { useEffect, useMemo, useState } from 'react'
import { ClipboardCheck, KeyRound, Pencil, Plus, Search, Trash2, UserCheck, UserX } from 'lucide-react'
import type { Analista } from '../lib/types'
import { useVista } from '../lib/vista'
import { store } from '../lib/store'
import { normalizar } from '../lib/format'
import { ir } from '../lib/router'
import { listarUsuarios, type UsuarioAdmin } from '../lib/usuarios'
import { avisar, confirmar } from '../components/feedback'
import { Modal } from '../components/Modal'
import { Avatar, Boton, BotonIcono, Campo, Entrada, Insignia, Interruptor, Selector, Tarjeta, Vacio, cx } from '../components/ui'

type FiltroEstado = 'activos' | 'inactivos' | 'todos'

export function AnalistasCalidad() {
  const { db } = useVista()
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([])
  const [edicion, setEdicion] = useState<Analista | null>(null)
  const [q, setQ] = useState('')
  const [estado, setEstado] = useState<FiltroEstado>('activos')

  useEffect(() => {
    listarUsuarios()
      .then(setUsuarios)
      .catch(() => setUsuarios([]))
  }, [])

  const evaluaciones = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of db.evaluaciones) m.set(e.analistaId, (m.get(e.analistaId) ?? 0) + 1)
    return m
  }, [db.evaluaciones])

  const usuarioDe = (analistaId: string) => usuarios.find((u) => u.analistaId === analistaId)

  const visibles = useMemo(() => {
    const t = normalizar(q)
    return db.analistas.filter((a) => (estado === 'todos' || (estado === 'activos') === a.activo) && (!t || normalizar(`${a.nombre} ${a.corto}`).includes(t)))
  }, [db.analistas, q, estado])

  async function eliminar(a: Analista) {
    const n = evaluaciones.get(a.id) ?? 0
    const u = usuarioDe(a.id)
    const ok = await confirmar({
      titulo: n ? `Desactivar a ${a.nombre}` : `Eliminar a ${a.nombre}`,
      texto: [
        n ? `Tiene ${n} evaluaciones: se desactivará para conservar el historial.` : 'No tiene evaluaciones: se eliminará de la lista.',
        u ? `El usuario ${u.nombre} quedará sin analista vinculado; reasígnalo en Usuarios y accesos.` : '',
      ]
        .filter(Boolean)
        .join(' '),
      confirmar: n ? 'Desactivar' : 'Eliminar',
      peligro: true,
    })
    if (!ok) return
    await store.op('analista.eliminar', { id: a.id })
    setEdicion(null)
  }

  const activos = db.analistas.filter((a) => a.activo)
  const conUsuario = activos.filter((a) => usuarioDe(a.id)).length
  const resumen = [
    { etiqueta: 'Analistas activos', valor: activos.length, icono: <UserCheck className="size-4" /> },
    { etiqueta: 'Con acceso al portal', valor: conUsuario, icono: <KeyRound className="size-4" /> },
    { etiqueta: 'Sin acceso al portal', valor: activos.length - conUsuario, icono: <UserX className="size-4" />, alerta: true },
    { etiqueta: 'Evaluaciones registradas', valor: db.evaluaciones.length, icono: <ClipboardCheck className="size-4" /> },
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
            <Entrada prefijo={<Search className="size-4" />} placeholder="Buscar analista" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Selector value={estado} onChange={(e) => setEstado(e.target.value as FiltroEstado)} className="w-[140px]" aria-label="Estado">
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
            <option value="todos">Todos</option>
          </Selector>
          <Boton className="ml-auto" tam="sm" variante="primario" icono={<Plus className="size-4" />} onClick={() => setEdicion({ id: '', nombre: '', corto: '', activo: true, alias: [] })}>
            Agregar analista
          </Boton>
        </div>

        {visibles.length === 0 ? (
          <Vacio icono={<UserCheck />} titulo="No hay analistas con estos filtros" className="border-t border-line py-10" />
        ) : (
          <div className="desplazable overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead>
                <tr className="border-t border-line text-left text-[12px] text-ink-2">
                  <th className="py-2 pr-3 pl-5 font-medium">Analista</th>
                  <th className="px-3 py-2 text-right font-medium">Evaluaciones</th>
                  <th className="px-3 py-2 font-medium">Usuario del portal</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="py-2 pr-5 pl-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((a) => {
                  const u = usuarioDe(a.id)
                  return (
                    <tr key={a.id} onClick={() => setEdicion({ ...a })} className={cx('cursor-pointer border-t border-line hover:bg-hover', !a.activo && 'opacity-60')}>
                      <td className="py-2.5 pr-3 pl-5">
                        <div className="flex items-center gap-3">
                          <Avatar nombre={a.nombre} tam={32} />
                          <div className="min-w-0">
                            <div className="truncate font-medium">{a.nombre}</div>
                            <div className="truncate text-[12px] text-ink-2">{a.corto}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular">{evaluaciones.get(a.id) ?? 0}</td>
                      <td className="px-3 py-2.5">
                        {u ? (
                          <span className="block truncate">
                            {u.nombre} <span className="text-ink-3">· {u.correo}</span>
                          </span>
                        ) : (
                          <Insignia tono="ambar">Sin usuario</Insignia>
                        )}
                      </td>
                      <td className="px-3 py-2.5">{a.activo ? <Insignia tono="verde">Activo</Insignia> : <Insignia>Inactivo</Insignia>}</td>
                      <td className="py-2.5 pr-5 pl-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <BotonIcono tam="sm" etiqueta="Editar" onClick={() => setEdicion({ ...a })}>
                            <Pencil className="size-4" />
                          </BotonIcono>
                          <BotonIcono tam="sm" etiqueta={evaluaciones.get(a.id) ? 'Desactivar' : 'Eliminar'} disabled={!a.activo && !!evaluaciones.get(a.id)} onClick={() => eliminar(a)}>
                            <Trash2 className="size-4" />
                          </BotonIcono>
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

      {edicion && <FormularioAnalista inicial={edicion} usuario={edicion.id ? usuarioDe(edicion.id) : undefined} onCerrar={() => setEdicion(null)} onEliminar={eliminar} />}
    </div>
  )
}

function FormularioAnalista({
  inicial,
  usuario,
  onCerrar,
  onEliminar,
}: {
  inicial: Analista
  usuario?: UsuarioAdmin
  onCerrar: () => void
  onEliminar: (a: Analista) => void
}) {
  const [edicion, setEdicion] = useState(inicial)
  const [guardando, setGuardando] = useState(false)

  async function guardar() {
    const nombre = edicion.nombre.trim()
    if (!nombre) return avisar({ tipo: 'error', titulo: 'Escribe el nombre del analista' })
    setGuardando(true)
    try {
      const id = edicion.id || normalizar(nombre).replace(/\s+/g, '-')
      await store.op('analista.guardar', { ...edicion, id, nombre, corto: edicion.corto.trim() || nombre })
      avisar({ tipo: 'exito', titulo: edicion.id ? 'Analista actualizado' : 'Analista agregado' })
      onCerrar()
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo guardar', texto: err instanceof Error ? err.message : String(err) })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={edicion.id ? 'Editar analista' : 'Nuevo analista'} onCerrar={onCerrar}>
      <div className="flex flex-col gap-3">
        <Campo etiqueta="Nombre completo" ayuda="Aparece en las evaluaciones y en las firmas.">
          <Entrada autoFocus value={edicion.nombre} onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })} />
        </Campo>
        <Campo etiqueta="Nombre corto" ayuda="Se usa en tablas y gráficos. Si lo dejas vacío, se usa el nombre completo.">
          <Entrada value={edicion.corto} onChange={(e) => setEdicion({ ...edicion, corto: e.target.value })} />
        </Campo>
        {edicion.id && (
          <div className="flex items-center gap-3 rounded-xl bg-fill px-3 py-2.5">
            <Interruptor etiqueta="Activo" activo={edicion.activo} onChange={(v) => setEdicion({ ...edicion, activo: v })} />
            <span className="text-[13px] text-ink-2">{edicion.activo ? 'Activo: aparece en los formularios' : 'Inactivo: no aparece en los formularios'}</span>
          </div>
        )}
        <div className="rounded-xl border border-line px-3 py-2.5 text-[13px]">
          {usuario ? (
            <span>
              Acceso al portal: <span className="font-medium">{usuario.nombre}</span> <span className="text-ink-3">· {usuario.correo}</span>
            </span>
          ) : (
            <span className="text-ink-2">
              Sin acceso al portal.{' '}
              <button
                className="font-medium text-accent-ink hover:underline"
                onClick={() => {
                  onCerrar()
                  ir('ajustes', { sub: 'usuarios' })
                }}
              >
                Crear usuario en Usuarios y accesos
              </button>
            </span>
          )}
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        {edicion.id ? (
          <Boton tam="sm" icono={<Trash2 className="size-4" />} onClick={() => onEliminar(inicial)}>
            Eliminar
          </Boton>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primario" cargando={guardando} onClick={guardar}>
            {edicion.id ? 'Guardar cambios' : 'Agregar analista'}
          </Boton>
        </div>
      </div>
    </Modal>
  )
}
