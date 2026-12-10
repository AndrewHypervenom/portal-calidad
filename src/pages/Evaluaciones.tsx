import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Download, FileSignature, Filter, ListChecks, Search, ShieldAlert, SlidersHorizontal, X } from 'lucide-react'
import type { Evaluacion } from '../lib/types'
import { useVista } from '../lib/vista'
import { useAnalistaPropio } from '../lib/store'
import { abrirPanel, ir, setParams, useRuta } from '../lib/router'
import { cedulaPorId } from '../lib/catalog'
import { semaforoDe } from '../lib/scoring'
import { evaluacionesDeDoc } from '../lib/plans'
import { fechaConDia, fechaCorta, fechaLarga } from '../lib/dates'
import { duracion, nombreCorto, normalizar, num, pct } from '../lib/format'
import { exportarLibro, hojasEvaluaciones } from '../lib/excel'
import { EncabezadoPagina } from '../components/Layout'
import { avisar } from '../components/feedback'
import { Boton, Entrada, Insignia, NivelBadge, Puntaje, SemaforoPill, Selector, Tarjeta, Vacio, cx } from '../components/ui'

type Orden = 'fecha' | 'agente' | 'puntaje' | 'cedula' | 'analista' | 'folio'
type FiltroRes = 'todas' | 'verde' | 'amarillo' | 'rojo' | 'critico'

const RESULTADOS: { valor: FiltroRes; etiqueta: string; color?: string }[] = [
  { valor: 'todas', etiqueta: 'Todas' },
  { valor: 'verde', etiqueta: 'En meta', color: 'var(--good)' },
  { valor: 'amarillo', etiqueta: 'En riesgo', color: 'var(--warn)' },
  { valor: 'rojo', etiqueta: 'Bajo', color: 'var(--bad)' },
  { valor: 'critico', etiqueta: 'Error crítico', color: 'var(--bad-ink)' },
]

export function Evaluaciones() {
  const { db, evals, rango, cfg, derivados } = useVista()
  const ruta = useRuta()
  const q = ruta.params.get('q') ?? ''
  const cedula = ruta.params.get('cedula') ?? ''
  const analista = ruta.params.get('analista') ?? ''
  const rubro = ruta.params.get('rubro') ?? ''
  const semana = ruta.params.get('semana') ?? ''
  const res = (ruta.params.get('critico') === '1' ? 'critico' : ruta.params.get('res') ?? 'todas') as FiltroRes
  const [orden, setOrden] = useState<{ campo: Orden; desc: boolean }>({ campo: 'fecha', desc: true })
  const [limite, setLimite] = useState(80)
  const propio = useAnalistaPropio()
  const [verFiltros, setVerFiltros] = useState(false)

  const base = useMemo(() => {
    const n = normalizar(q)
    const temaKeys = rubro ? new Set(Object.values(db.catalogo.items).filter((i) => i.tema === rubro).map((i) => i.key)) : null
    return evals.filter((e) => {
      if (cedula && e.cedulaId !== cedula) return false
      if (analista && e.analistaId !== analista) return false
      if (semana && String(e.semana) !== semana) return false
      if (temaKeys && !Object.entries(e.respuestas).some(([k, r]) => r === 'N' && temaKeys.has(k))) return false
      if (n && !normalizar(`${e.folio} ${e.agenteNombre} ${e.agenteId} ${e.idCaso} ${e.analista} ${e.observaciones}`).includes(n)) return false
      return true
    })
  }, [evals, q, cedula, analista, semana, rubro, db.catalogo.items])

  const conteos = useMemo(() => {
    const c: Record<FiltroRes, number> = { todas: base.length, verde: 0, amarillo: 0, rojo: 0, critico: 0 }
    for (const e of base) {
      if (e.critico) c.critico++
      else {
        const sem = semaforoDe(e.puntaje, e.critico, cfg)
        if (sem) c[sem]++
      }
    }
    return c
  }, [base, cfg])

  const filtradas = useMemo(() => {
    let l = base.filter((e) => {
      if (res === 'todas') return true
      if (res === 'critico') return e.critico
      return !e.critico && semaforoDe(e.puntaje, e.critico, cfg) === res
    })
    const dir = orden.desc ? -1 : 1
    const cmp: Record<Orden, (a: Evaluacion, b: Evaluacion) => number> = {
      fecha: (a, b) => a.fechaEvaluacion.localeCompare(b.fechaEvaluacion) || a.creadoEn.localeCompare(b.creadoEn),
      folio: (a, b) => a.folio.localeCompare(b.folio),
      agente: (a, b) => a.agenteNombre.localeCompare(b.agenteNombre, 'es'),
      puntaje: (a, b) => (a.puntaje ?? -1) - (b.puntaje ?? -1),
      cedula: (a, b) => a.cedulaId.localeCompare(b.cedulaId),
      analista: (a, b) => a.analista.localeCompare(b.analista, 'es'),
    }
    l = l.slice().sort((a, b) => cmp[orden.campo](a, b) * dir)
    return l
  }, [base, res, orden, cfg])

  const conPuntaje = filtradas.filter((e) => e.puntaje !== null)
  const promedio = conPuntaje.length ? conPuntaje.reduce((t, e) => t + (e.puntaje ?? 0), 0) / conPuntaje.length : null
  const rubroTexto = rubro ? Object.values(db.catalogo.items).find((i) => i.tema === rubro)?.topico : null
  const hayFiltros = q || cedula || analista || rubro || semana || res !== 'todas'
  const filtrosActivos = [cedula, analista, semana, rubro, res !== 'todas'].filter(Boolean).length
  const semanas = [...new Set(evals.map((e) => e.semana))].sort()
  const docsPorEval = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of db.documentos) if (!d.anulado) for (const id of evaluacionesDeDoc(d)) m.set(id, (m.get(id) ?? 0) + 1)
    return m
  }, [db.documentos])

  const nombreAnalistaF = analista ? (db.analistas.find((a) => a.id === analista)?.nombre ?? analista) : propio !== null ? 'Mis evaluaciones' : 'Todos los analistas'
  const nombreCedulaF = cedula ? (db.catalogo.cedulas.find((c) => c.id === cedula)?.nombre ?? cedula) : 'Todas las cédulas'
  const alcance = `${rango.etiqueta} · ${nombreAnalistaF} · ${nombreCedulaF}`

  const exportar = async () => {
    const filtros = [
      { Filtro: 'Periodo', Valor: `${rango.etiqueta} (${fechaLarga(rango.desde)} a ${fechaLarga(rango.hasta)})` },
      { Filtro: 'Analista', Valor: nombreAnalistaF },
      { Filtro: 'Cédula', Valor: nombreCedulaF },
      ...(semana ? [{ Filtro: 'Semana del mes', Valor: `Semana ${semana}` }] : []),
      ...(rubroTexto ? [{ Filtro: 'Rubro', Valor: rubroTexto }] : []),
      ...(res !== 'todas' ? [{ Filtro: 'Resultado', Valor: res === 'critico' ? 'Con error crítico' : res }] : []),
      ...(q ? [{ Filtro: 'Búsqueda', Valor: q }] : []),
      { Filtro: 'Evaluaciones exportadas', Valor: String(filtradas.length) },
      { Filtro: 'Generado', Valor: new Date().toLocaleString('es-CO') },
    ]
    const partes = [rango.desde, rango.hasta, analista && normalizar(nombreAnalistaF).replace(/\s+/g, '-'), cedula && normalizar(nombreCedulaF).replace(/\s+/g, '-')].filter(Boolean)
    try {
      await exportarLibro(`evaluaciones-${partes.join('_')}`, [{ nombre: 'Filtros', filas: filtros, anchos: { Filtro: 24, Valor: 60 } }, ...hojasEvaluaciones(db, filtradas)])
      avisar({ tipo: 'exito', titulo: 'Excel descargado', texto: `${filtradas.length} evaluaciones` })
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo exportar', texto: String(err) })
    }
  }

  const encabezado = (campo: Orden, texto: string, clase = '') => (
    <th className={cx('px-3 pb-2 font-medium', clase)}>
      <button onClick={() => setOrden((o) => ({ campo, desc: o.campo === campo ? !o.desc : campo === 'fecha' || campo === 'puntaje' }))} className="inline-flex items-center gap-1 hover:text-ink">
        {texto}
        {orden.campo === campo && (orden.desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </th>
  )

  return (
    <div>
      <EncabezadoPagina
        titulo="Evaluaciones"
        subtitulo={`${num(filtradas.length)} de ${num(evals.length)} en ${rango.etiqueta.toLowerCase()}`}
        acciones={
          <>
            <Boton tam="sm" icono={<Download className="size-4" />} onClick={exportar} disabled={!filtradas.length} title={`Se exporta: ${alcance}. Cambia el periodo arriba (mes o rango de fechas) y los filtros de cédula y analista.`}>
              Exportar {num(filtradas.length)} a Excel
            </Boton>
          </>
        }
      />
      <Tarjeta className="mb-4 overflow-hidden">
        <div className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <Entrada
              prefijo={<Search className="size-4" />}
              placeholder="Buscar ejecutivo, folio, caso u observación…"
              value={q}
              onChange={(e) => setParams({ q: e.target.value })}
              className="min-w-0 flex-1"
            />
            <button
              onClick={() => setVerFiltros((v) => !v)}
              aria-expanded={verFiltros}
              className={cx('inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[12px] border px-3 text-[13px] font-medium md:hidden', filtrosActivos ? 'border-ink bg-ink text-surface' : 'border-line bg-surface')}
            >
              <SlidersHorizontal className="size-4" />
              Filtros{filtrosActivos ? ` (${filtrosActivos})` : ''}
              <ChevronDown className={cx('size-4 transition-transform', verFiltros && 'rotate-180')} />
            </button>
          </div>
          <div className={cx(verFiltros ? 'flex' : 'hidden', 'flex-col gap-3 md:flex')}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(190px, 100%), 1fr))', gap: 10 }}>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-medium tracking-wide text-ink-3 uppercase">Cédula</span>
              <Selector value={cedula} onChange={(e) => setParams({ cedula: e.target.value })} aria-label="Cédula">
                <option value="">Todas las cédulas</option>
                {db.catalogo.cedulas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </Selector>
            </label>
            {propio === null && (
              <label className="flex flex-col gap-1">
                <span className="text-[11.5px] font-medium tracking-wide text-ink-3 uppercase">Analista</span>
                <Selector value={analista} onChange={(e) => setParams({ analista: e.target.value })} aria-label="Analista">
                  <option value="">Todos los analistas</option>
                  {db.analistas
                    .filter((a) => a.activo || a.id === analista || evals.some((e) => e.analistaId === a.id))
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                </Selector>
              </label>
            )}
            {rango.mes && (
              <label className="flex flex-col gap-1">
                <span className="text-[11.5px] font-medium tracking-wide text-ink-3 uppercase">Semana del mes</span>
                <Selector value={semana} onChange={(e) => setParams({ semana: e.target.value })} aria-label="Semana del mes">
                  <option value="">Todas las semanas</option>
                  {semanas.map((s) => (
                    <option key={s} value={String(s)}>
                      Semana {s}
                    </option>
                  ))}
                </Selector>
              </label>
            )}
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Resultado">
            {RESULTADOS.map((r) => {
              const activo = res === r.valor
              return (
                <button
                  key={r.valor}
                  role="radio"
                  aria-checked={activo}
                  onClick={() => setParams({ res: r.valor === 'todas' || r.valor === 'critico' ? null : r.valor, critico: r.valor === 'critico' ? '1' : null })}
                  className={cx(
                    'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors',
                    activo ? 'border-ink bg-ink text-surface' : 'border-line bg-surface hover:bg-hover',
                  )}
                >
                  {r.color && <span className="size-2 rounded-full" style={{ background: r.color }} />}
                  {r.etiqueta}
                  <span className={cx('rounded-full px-1.5 text-[11.5px] tabular', activo ? 'bg-white/20' : 'bg-surface-2 text-ink-2')}>{num(conteos[r.valor])}</span>
                </button>
              )
            })}
          </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line bg-surface-2 px-4 py-2.5 text-[12.5px] text-ink-2">
          <span>
            <span className="font-semibold text-ink">{num(filtradas.length)}</span> evaluaciones · {rango.etiqueta}
            {promedio !== null && (
              <>
                {' '}· promedio <span className="font-semibold text-ink">{pct(promedio)}</span>
              </>
            )}
          </span>
          {rubroTexto && (
            <Insignia tono="azul" icono={<Filter className="size-3" />}>
              Falló: {rubroTexto}
              <button className="ml-1" onClick={() => setParams({ rubro: null })} aria-label="Quitar filtro de rubro">
                <X className="size-3" />
              </button>
            </Insignia>
          )}
          <span className="hidden text-ink-3 md:inline">El periodo se cambia en el selector de fecha de arriba.</span>
          {hayFiltros && (
            <button className="ml-auto font-medium text-accent-ink hover:underline" onClick={() => setParams({ q: null, cedula: null, analista: null, rubro: null, semana: null, res: null, critico: null })}>
              Quitar filtros
            </button>
          )}
        </div>
      </Tarjeta>

      {filtradas.length === 0 ? (
        <Tarjeta>
          <Vacio icono={<ListChecks />} titulo="Sin evaluaciones" texto="Ajusta los filtros o el periodo de la barra superior." accion={<Boton variante="primario" onClick={() => ir('evaluar')}>Nueva evaluación</Boton>} />
        </Tarjeta>
      ) : (
        <>
          <Tarjeta className="hidden overflow-hidden lg:block">
            <div className="desplazable overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-left text-[12px] text-ink-2">
                    <th className="w-0 pl-5" />
                    {encabezado('fecha', 'Fecha y folio', 'pl-1')}
                    {encabezado('agente', 'Ejecutivo')}
                    {encabezado('cedula', 'Cédula')}
                    {propio === null && encabezado('analista', 'Analista', 'hidden lg:table-cell')}
                    <th className="hidden px-3 pb-2 text-right font-medium 2xl:table-cell">Duración</th>
                    {encabezado('puntaje', 'Calificación')}
                    <th className="hidden px-3 pb-2 font-medium 2xl:table-cell">Resultado</th>
                    <th className="px-3 pr-5 pb-2 font-medium">Plan</th>
                  </tr>
                </thead>
                <tbody>
                  {filtradas.slice(0, limite).map((e) => {
                    const info = derivados.info.get(e.id)
                    const docs = docsPorEval.get(e.id)
                    return (
                      <tr key={e.id} onClick={() => abrirPanel('ev', e.id)} className="group cursor-pointer border-t border-line transition-colors hover:bg-hover">
                        <td className="pl-5">{e.critico && <ShieldAlert className="size-4 text-bad-ink" aria-label="Error crítico" />}</td>
                        <td className="py-2.5 pr-3 pl-1 whitespace-nowrap">
                          <span className="block">{fechaConDia(e.fechaEvaluacion)}</span>
                          <span className="block text-[11.5px] font-medium text-ink-3 tabular">{e.folio}</span>
                        </td>
                        <td className="max-w-[230px] px-3 py-2.5">
                          <span className="block truncate font-medium">{e.agenteNombre}</span>
                          <span className="block truncate text-[11.5px] text-ink-3">
                            {e.agenteId} · {e.canal === 'Inbound' ? 'Inbound' : e.proceso}
                          </span>
                        </td>
                        <td className="max-w-[200px] px-3 py-2.5">
                          <span className="block truncate" title={cedulaPorId(db.catalogo, e.cedulaId)?.nombre}>{cedulaPorId(db.catalogo, e.cedulaId)?.nombre}</span>
                          {e.canal === 'Monitoreo' && <span className="block truncate text-[11.5px] text-ink-3">{e.tipoLlamada}</span>}
                        </td>
                        {propio === null && <td className="hidden px-3 py-2.5 whitespace-nowrap text-ink-2 lg:table-cell">{nombreCorto(e.analista)}</td>}
                        <td className="hidden px-3 py-2.5 text-right text-ink-2 tabular 2xl:table-cell">{duracion(e.duracionSeg)}</td>
                        <td className="px-3 py-2.5">
                          <Puntaje valor={e.puntaje} critico={e.critico} meta={cfg.meta} umbral={cfg.umbralRojo} />
                        </td>
                        <td className="hidden px-3 py-2.5 2xl:table-cell">
                          <SemaforoPill estado={semaforoDe(e.puntaje, e.critico, cfg)} critico={e.critico} compacto />
                        </td>
                        <td className="px-3 py-2.5 pr-5 whitespace-nowrap">
                          <span className="flex items-center gap-1.5">
                            {info && info.nivel > 0 ? (
                              <span title={info.reincidencia > 0 ? `Nivel ${info.nivel}: repite un rubro por ${info.reincidencia + 1}.ª vez en 30 días` : `Nivel ${info.nivel}`} className="inline-flex items-center gap-1">
                                <NivelBadge nivel={info.nivel} corto />
                                {info.reincidencia > 0 && <span className="text-[11px] font-semibold text-violet">↻{info.reincidencia + 1}</span>}
                              </span>
                            ) : (
                              <span className="text-ink-3">—</span>
                            )}
                            {docs ? (
                              <span title={`${docs} documento(s)`} className="inline-flex items-center gap-0.5 text-[11.5px] text-ink-2">
                                <FileSignature className="size-3.5" />
                                {docs}
                              </span>
                            ) : null}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Tarjeta>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:hidden">
            {filtradas.slice(0, limite).map((e) => (
              <button key={e.id} onClick={() => abrirPanel('ev', e.id)} className="card flex items-center gap-3 p-3.5 text-left">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{e.agenteNombre}</p>
                  <p className="truncate text-[12px] text-ink-2">
                    {e.folio} · {fechaCorta(e.fechaEvaluacion)} · {cedulaPorId(db.catalogo, e.cedulaId)?.nombre}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Puntaje valor={e.puntaje} critico={e.critico} meta={cfg.meta} umbral={cfg.umbralRojo} grande />
                  <span className="flex gap-1">
                    {e.critico && <Insignia tono="rojo">Crítico</Insignia>}
                    {(derivados.info.get(e.id)?.nivel ?? 0) > 0 && <NivelBadge nivel={derivados.info.get(e.id)!.nivel} corto />}
                  </span>
                </div>
              </button>
            ))}
          </div>
          {filtradas.length > limite && (
            <div className="mt-4 flex justify-center">
              <Boton onClick={() => setLimite((l) => l + 120)}>Mostrar más ({num(filtradas.length - limite)} restantes)</Boton>
            </div>
          )}
        </>
      )}
    </div>
  )
}