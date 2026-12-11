import { useMemo, useState, type ReactNode } from 'react'
import { AlertTriangle, Check, Pencil, Plus, Search, Sprout, Trash2, Users } from 'lucide-react'
import type { Agente, Canal, Dictamen } from '../lib/types'
import { useVista } from '../lib/vista'
import { store } from '../lib/store'
import { normalizar } from '../lib/format'
import { diasEntre, fechaMedia, hoyIso } from '../lib/dates'
import { esNuevoIngreso } from '../lib/muestreo'
import { avisar, confirmar } from '../components/feedback'
import { Modal } from '../components/Modal'
import { Avatar, Boton, BotonIcono, Campo, Entrada, Insignia, Interruptor, Segmentado, Selector, Tarjeta, Vacio, cx } from '../components/ui'

const PROCESOS_POR_CANAL: Record<Canal, string[]> = { Inbound: ['Inbound'], Monitoreo: ['Monitoreo', 'VCAS', 'VRM', 'ATM', 'Back Up', 'Autorizaciones', 'Supervisión'] }

type FiltroEstado = 'activos' | 'inactivos' | 'todos'
type FiltroPendiente = 'ninguno' | 'provisional' | 'dictamen' | 'supervisor'
type Edicion = Agente & { idAnterior?: string }

const dictamenPendiente = (a: Agente) => !!a.fechaIngreso && !a.dictamen
const pendienteDe: Record<Exclude<FiltroPendiente, 'ninguno'>, (a: Agente) => boolean> = {
  provisional: (a) => !!a.idProvisional,
  dictamen: dictamenPendiente,
  supervisor: (a) => !a.supervisor?.trim(),
}

export function EjecutivosAjustes() {
  const { db } = useVista()
  const hoy = hoyIso()
  const [q, setQ] = useState('')
  const [canal, setCanal] = useState<'todos' | Canal>('todos')
  const [estado, setEstado] = useState<FiltroEstado>('activos')
  const [pendiente, setPendiente] = useState<FiltroPendiente>('ninguno')
  const [edicion, setEdicion] = useState<Edicion | null>(null)

  const evaluaciones = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of db.evaluaciones) m.set(e.agenteId, (m.get(e.agenteId) ?? 0) + 1)
    return m
  }, [db.evaluaciones])
  const conteo = (id: string) => evaluaciones.get(id) ?? 0

  const lista = useMemo(() => {
    const n = normalizar(q)
    return db.agentes
      .filter(
        (a) =>
          (canal === 'todos' || a.canal === canal) &&
          (estado === 'todos' || (estado === 'activos') === a.activo) &&
          (pendiente === 'ninguno' || pendienteDe[pendiente](a)) &&
          (!n || normalizar(`${a.nombre} ${a.id} ${a.proceso} ${a.supervisor ?? ''} ${(a.alias ?? []).join(' ')}`).includes(n)),
      )
      .sort((a, b) => Number(b.activo) - Number(a.activo) || a.canal.localeCompare(b.canal) || a.nombre.localeCompare(b.nombre, 'es'))
  }, [db.agentes, q, canal, estado, pendiente])

  const activos = db.agentes.filter((a) => a.activo)
  const resumen = [
    { etiqueta: 'Ejecutivos activos', valor: activos.length, detalle: `${activos.filter((a) => a.canal === 'Inbound').length} Inbound · ${activos.filter((a) => a.canal === 'Monitoreo').length} Monitoreo`, icono: <Users className="size-4" /> },
    { etiqueta: 'Nuevos ingresos', valor: activos.filter((a) => esNuevoIngreso(a, hoy)).length, detalle: 'En sus primeros 60 días', icono: <Sprout className="size-4" /> },
    { etiqueta: 'Dictamen pendiente', valor: activos.filter(dictamenPendiente).length, detalle: 'Periodo de prueba sin cerrar', icono: <Check className="size-4" />, alerta: true },
    { etiqueta: 'IDs provisionales', valor: db.agentes.filter((a) => a.idProvisional).length, detalle: 'Reemplazar por el ID real', icono: <AlertTriangle className="size-4" />, alerta: true },
  ]

  async function eliminar(a: Agente) {
    const n = conteo(a.id)
    const ok = await confirmar({
      titulo: n ? `Desactivar a ${a.nombre}` : `Eliminar a ${a.nombre}`,
      texto: n ? `Tiene ${n} evaluaciones: se desactivará para conservar su historial.` : 'No tiene evaluaciones: se eliminará de la lista.',
      confirmar: n ? 'Desactivar' : 'Eliminar',
      peligro: true,
    })
    if (!ok) return
    await store.op('agente.eliminar', { id: a.id })
    setEdicion(null)
  }

  const nuevo = () => setEdicion({ id: '', nombre: '', canal: canal === 'todos' ? 'Inbound' : canal, proceso: canal === 'Monitoreo' ? 'Monitoreo' : 'Inbound', activo: true })

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {resumen.map((r) => (
          <Tarjeta key={r.etiqueta} className="flex items-center gap-3 px-4 py-3">
            <span className={cx('flex size-9 shrink-0 items-center justify-center rounded-full', r.alerta && r.valor ? 'bg-warn-soft text-warn-ink' : 'bg-fill text-ink-2')}>{r.icono}</span>
            <span className="min-w-0">
              <span className="block text-[22px] leading-none font-semibold tabular">{r.valor}</span>
              <span className="block truncate text-[12px] text-ink-2">{r.etiqueta}</span>
              <span className="block truncate text-[11.5px] text-ink-3">{r.detalle}</span>
            </span>
          </Tarjeta>
        ))}
      </div>

      <Tarjeta className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-3">
          <div className="w-full sm:w-[260px]">
            <Entrada prefijo={<Search className="size-4" />} placeholder="Buscar ejecutivo, ID, proceso o supervisor" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Segmentado<'todos' | Canal>
            tam="sm"
            valor={canal}
            onChange={setCanal}
            opciones={[
              { valor: 'todos', etiqueta: 'Todos' },
              { valor: 'Inbound', etiqueta: 'Inbound' },
              { valor: 'Monitoreo', etiqueta: 'Monitoreo' },
            ]}
          />
          <Selector value={estado} onChange={(e) => setEstado(e.target.value as FiltroEstado)} className="w-[130px]" aria-label="Estado">
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
            <option value="todos">Todos</option>
          </Selector>
          <Selector value={pendiente} onChange={(e) => setPendiente(e.target.value as FiltroPendiente)} className="w-[190px]" aria-label="Pendientes">
            <option value="ninguno">Sin filtro de pendientes</option>
            <option value="provisional">ID provisional</option>
            <option value="dictamen">Dictamen pendiente</option>
            <option value="supervisor">Sin supervisor</option>
          </Selector>
          <Boton className="ml-auto" tam="sm" variante="primario" icono={<Plus className="size-4" />} onClick={nuevo}>
            Agregar ejecutivo
          </Boton>
        </div>

        {lista.length === 0 ? (
          <Vacio icono={<Users />} titulo="No hay ejecutivos con estos filtros" className="border-t border-line py-10" />
        ) : (
          <div className="desplazable overflow-x-auto">
            <table className="w-full min-w-[900px] text-[13px]">
              <thead>
                <tr className="border-t border-line text-left text-[12px] text-ink-2">
                  <th className="py-2 pr-3 pl-5 font-medium">Ejecutivo</th>
                  <th className="px-3 py-2 font-medium">Canal · proceso</th>
                  <th className="px-3 py-2 font-medium">Supervisor</th>
                  <th className="px-3 py-2 font-medium">Ingreso</th>
                  <th className="px-3 py-2 text-right font-medium">Evaluaciones</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="py-2 pr-5 pl-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((a) => {
                  const editar = () => setEdicion({ ...a, idAnterior: a.id })
                  const n = conteo(a.id)
                  return (
                    <tr key={a.id} onClick={editar} className={cx('cursor-pointer border-t border-line hover:bg-hover', !a.activo && 'opacity-60')}>
                      <td className="py-2.5 pr-3 pl-5">
                        <div className="flex items-center gap-3">
                          <Avatar nombre={a.nombre} tam={32} />
                          <div className="min-w-0">
                            <div className="truncate font-medium">{a.nombre}</div>
                            <div className="flex items-center gap-1.5 text-[12px] text-ink-2 tabular">
                              {a.id}
                              {a.idProvisional && <Insignia tono="ambar">provisional</Insignia>}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-ink-2">
                        {a.canal} · {a.proceso}
                      </td>
                      <td className="px-3 py-2.5 text-ink-2">{a.supervisor || '—'}</td>
                      <td className="px-3 py-2.5">
                        <Ingreso agente={a} hoy={hoy} />
                      </td>
                      <td className="px-3 py-2.5 text-right tabular">{n}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {a.activo ? <Insignia tono="verde">Activo</Insignia> : <Insignia>Inactivo</Insignia>}
                          {a.dictamen && <Insignia tono={a.dictamen === 'acredita' ? 'verde' : 'rojo'}>{a.dictamen === 'acredita' ? 'Acredita' : 'No acredita'}</Insignia>}
                        </div>
                      </td>
                      <td className="py-2.5 pr-5 pl-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-end gap-1">
                          <BotonIcono tam="sm" etiqueta="Editar" onClick={editar}>
                            <Pencil className="size-4" />
                          </BotonIcono>
                          <BotonIcono tam="sm" etiqueta={n ? 'Desactivar' : 'Eliminar'} disabled={!a.activo && n > 0} onClick={() => eliminar(a)}>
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
        <p className="border-t border-line px-5 py-3 text-[12px] text-ink-3">
          {lista.length} de {db.agentes.length} ejecutivos. Los marcados como provisionales no tenían ID en los Excel de origen.
        </p>
      </Tarjeta>

      {edicion && <FormularioEjecutivo inicial={edicion} conteo={conteo} onCerrar={() => setEdicion(null)} onEliminar={eliminar} />}
    </div>
  )
}

function Ingreso({ agente, hoy }: { agente: Agente; hoy: string }) {
  if (!agente.fechaIngreso) return <span className="text-ink-3">—</span>
  if (esNuevoIngreso(agente, hoy)) {
    return (
      <span>
        <Insignia tono="azul">Día {diasEntre(agente.fechaIngreso, hoy)} de 60</Insignia>
        <span className="mt-0.5 block text-[11.5px] text-ink-3">{fechaMedia(agente.fechaIngreso)}</span>
      </span>
    )
  }
  return <span className="text-ink-2">{fechaMedia(agente.fechaIngreso)}</span>
}

function Bloque({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h4 className="mb-2 text-[12px] font-semibold tracking-wide text-ink-3 uppercase">{titulo}</h4>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
    </section>
  )
}

function FormularioEjecutivo({ inicial, conteo, onCerrar, onEliminar }: { inicial: Edicion; conteo: (id: string) => number; onCerrar: () => void; onEliminar: (a: Agente) => void }) {
  const { db } = useVista()
  const [edicion, setEdicion] = useState(inicial)
  const [guardando, setGuardando] = useState(false)

  async function guardar() {
    const id = edicion.id.trim().toUpperCase()
    if (!id || !edicion.nombre.trim()) return avisar({ tipo: 'error', titulo: 'Falta el ID o el nombre' })
    if (id !== edicion.idAnterior && db.agentes.some((a) => a.id === id)) return avisar({ tipo: 'error', titulo: 'Ese ID ya existe', texto: 'Usa otro identificador.' })
    if (edicion.idAnterior && id !== edicion.idAnterior && conteo(edicion.idAnterior)) {
      const ok = await confirmar({ titulo: 'Cambiar el ID', texto: `Se actualizarán ${conteo(edicion.idAnterior)} evaluaciones y sus documentos al nuevo ID ${id}.`, confirmar: 'Cambiar' })
      if (!ok) return
    }
    setGuardando(true)
    try {
      const ag: Edicion = { ...edicion, id, nombre: edicion.nombre.trim(), idProvisional: edicion.idProvisional && id === edicion.idAnterior ? true : undefined }
      await store.op('agente.guardar', ag)
      avisar({ tipo: 'exito', titulo: 'Ejecutivo guardado', texto: `${ag.nombre} (${ag.id})` })
      onCerrar()
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo guardar', texto: err instanceof Error ? err.message : String(err) })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Modal titulo={edicion.idAnterior ? `Editar ${edicion.idAnterior}` : 'Nuevo ejecutivo'} onCerrar={onCerrar} ancho={640}>
      <div className="desplazable -mx-1 flex max-h-[68vh] flex-col gap-5 overflow-y-auto px-1">
        <Bloque titulo="Identificación">
          <Campo etiqueta="ID (usuario / número de empleado)" ayuda={edicion.idProvisional ? 'ID provisional generado en la migración: reemplázalo por el real.' : undefined}>
            <Entrada autoFocus value={edicion.id} onChange={(e) => setEdicion({ ...edicion, id: e.target.value })} placeholder="DCA1234 o iniciales" />
          </Campo>
          <Campo etiqueta="Nombre completo">
            <Entrada value={edicion.nombre} onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })} />
          </Campo>
        </Bloque>

        <Bloque titulo="Asignación">
          <Campo etiqueta="Canal">
            <Segmentado<Canal>
              completo
              valor={edicion.canal}
              onChange={(c) => setEdicion({ ...edicion, canal: c, proceso: PROCESOS_POR_CANAL[c][0] })}
              opciones={[
                { valor: 'Inbound', etiqueta: 'Inbound' },
                { valor: 'Monitoreo', etiqueta: 'Monitoreo' },
              ]}
            />
          </Campo>
          <Campo etiqueta="Proceso">
            <Selector value={edicion.proceso} onChange={(e) => setEdicion({ ...edicion, proceso: e.target.value })}>
              {PROCESOS_POR_CANAL[edicion.canal].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Selector>
          </Campo>
          <Campo etiqueta="Supervisor(a)" className="sm:col-span-2">
            <Entrada value={edicion.supervisor ?? ''} onChange={(e) => setEdicion({ ...edicion, supervisor: e.target.value })} placeholder={db.config.supervisorOperaciones} />
          </Campo>
        </Bloque>

        <Bloque titulo="Periodo de prueba">
          <Campo etiqueta="Fecha de ingreso" ayuda="Durante 60 días entra al segmento de nuevo ingreso del muestreo.">
            <Entrada type="date" value={edicion.fechaIngreso ?? ''} max={hoyIso()} onChange={(e) => setEdicion({ ...edicion, fechaIngreso: e.target.value })} />
          </Campo>
          {edicion.fechaIngreso ? (
            <Campo etiqueta="Dictamen (corte 3, día 30)" ayuda="Alimenta el KPI “Nuevos ingresos que acreditan”.">
              <Segmentado<Dictamen | ''>
                completo
                valor={edicion.dictamen ?? ''}
                onChange={(v) => setEdicion({ ...edicion, dictamen: v || undefined, fechaDictamen: v ? edicion.fechaDictamen || hoyIso() : undefined })}
                opciones={[
                  { valor: '', etiqueta: 'Pendiente' },
                  { valor: 'acredita', etiqueta: 'Acredita' },
                  { valor: 'no-acredita', etiqueta: 'No acredita' },
                ]}
              />
            </Campo>
          ) : (
            <p className="self-center text-[12.5px] text-ink-3">El dictamen aparece al registrar la fecha de ingreso.</p>
          )}
        </Bloque>

        <section>
          <h4 className="mb-2 text-[12px] font-semibold tracking-wide text-ink-3 uppercase">Estado</h4>
          <div className="flex items-center gap-3 rounded-xl bg-fill px-3 py-2.5">
            <Interruptor etiqueta="Activo" activo={edicion.activo} onChange={(v) => setEdicion({ ...edicion, activo: v })} />
            <span className="text-[13px] text-ink-2">{edicion.activo ? 'Activo: se evalúa y cuenta en cobertura' : 'Inactivo: se conserva su historial'}</span>
          </div>
          {!!edicion.alias?.length && <p className="mt-2 text-[12.5px] text-ink-3">También aparece en los Excel como: {edicion.alias.join(', ')}</p>}
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        {edicion.idAnterior ? (
          <Boton tam="sm" icono={<Trash2 className="size-4" />} onClick={() => onEliminar(inicial)}>
            {conteo(edicion.idAnterior) ? 'Desactivar' : 'Eliminar'}
          </Boton>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton variante="primario" icono={<Check className="size-4" />} cargando={guardando} onClick={guardar}>
            {edicion.idAnterior ? 'Guardar cambios' : 'Agregar ejecutivo'}
          </Boton>
        </div>
      </div>
    </Modal>
  )
}
