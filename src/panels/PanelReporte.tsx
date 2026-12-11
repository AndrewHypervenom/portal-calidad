import { useMemo, useState, type ReactNode } from 'react'
import { FileText, ThumbsUp, TrendingDown } from 'lucide-react'
import { useVista } from '../lib/vista'
import { abrirPanel, cerrarPanel } from '../lib/router'
import { enMeta, erroresPorTema, promedio } from '../lib/analytics'
import { pct } from '../lib/format'
import { Hoja } from '../components/Hoja'
import { Avatar, Boton, Insignia, Puntaje, SemaforoPill, cx } from '../components/ui'
import { FilaEvaluacion, Grupo, Seccion } from './comunes'

interface Rubro {
  tema: string
  nombre: string
  fallas: number
  evaluados: number
  critico: boolean
}

function ListaRubros({ rubros, positivo, vacio }: { rubros: Rubro[]; positivo: boolean; vacio: string }) {
  const [todos, setTodos] = useState(false)
  if (!rubros.length) return <p className="rounded-[14px] bg-surface-2/70 px-3.5 py-3 text-[12.5px] text-ink-2">{vacio}</p>
  const mostrados = todos ? rubros : rubros.slice(0, 5)
  return (
    <Grupo>
      {mostrados.map((r) => {
        const parte = positivo ? 1 : r.fallas / Math.max(1, r.evaluados)
        const color = positivo ? 'var(--good)' : r.critico ? 'var(--bad)' : 'var(--warn)'
        return (
          <div key={r.tema} className="border-t border-line px-3.5 py-2.5 first:border-t-0">
            <div className="flex items-start justify-between gap-3 text-[13px]">
              <span className="min-w-0 leading-snug">{r.nombre}</span>
              <span className={cx('shrink-0 font-semibold tabular', positivo ? 'text-good-ink' : r.critico ? 'text-bad-ink' : 'text-warn-ink')}>
                {positivo ? `${r.evaluados} de ${r.evaluados}` : `${r.fallas} de ${r.evaluados}`}
              </span>
            </div>
            <div className="mt-1.5 overflow-hidden rounded-full" style={{ height: 4, background: 'var(--fill-2)' }}>
              <div className="rounded-full" style={{ height: 4, width: `${Math.round(parte * 100)}%`, background: color }} />
            </div>
          </div>
        )
      })}
      {rubros.length > 5 && (
        <button className="enlace w-full border-t border-line px-3.5 py-2 text-left text-[12.5px] font-medium" onClick={() => setTodos(!todos)}>
          {todos ? 'Ver menos' : `Ver los ${rubros.length}`}
        </button>
      )}
    </Grupo>
  )
}

function Cifra({ etiqueta, valor, pie, tono }: { etiqueta: string; valor: ReactNode; pie?: string; tono?: string }) {
  return (
    <div className={cx('rounded-[14px] p-3', tono ?? 'bg-surface-2/70')}>
      <p className="text-[12px] text-ink-2">{etiqueta}</p>
      <div className="mt-0.5 text-[20px] font-bold tracking-[-0.02em] tabular">{valor}</div>
      {pie && <p className="text-[11.5px] text-ink-3">{pie}</p>}
    </div>
  )
}

export function PanelReporte({ id, profundidad, arriba }: { id: string; profundidad: number; arriba: boolean }) {
  const { db, evals: todas, cfg, rango, semaforos } = useVista()
  const evals = useMemo(() => todas.filter((e) => e.agenteId === id).sort((a, b) => b.fechaEvaluacion.localeCompare(a.fechaEvaluacion)), [todas, id])
  const agente = db.agentes.find((a) => a.id === id)
  const nombre = agente?.nombre ?? evals[0]?.agenteNombre ?? id

  const temas = useMemo(() => erroresPorTema(evals, db.catalogo), [evals, db.catalogo])
  const aRubro = (t: (typeof temas)[number]): Rubro => ({ tema: t.tema, nombre: t.topico, fallas: t.fallas, evaluados: t.evaluados, critico: t.criticos > 0 })
  const oportunidades = temas.filter((t) => t.fallas > 0).sort((a, b) => b.fallas / b.evaluados - a.fallas / a.evaluados || b.fallas - a.fallas).map(aRubro)
  const fortalezas = temas.filter((t) => t.fallas === 0).sort((a, b) => b.evaluados - a.evaluados).map(aRubro)

  const prom = promedio(evals.map((e) => e.puntaje))
  const nMeta = evals.filter((e) => enMeta(e, cfg)).length
  const criticos = evals.filter((e) => e.critico).length
  const perfectas = evals.filter((e) => !e.critico && e.puntaje !== null && e.puntaje >= 1 - 1e-9).length
  const todasEnMeta = evals.length > 0 && nMeta === evals.length

  return (
    <Hoja
      onCerrar={cerrarPanel}
      profundidad={profundidad}
      arriba={arriba}
      encabezado={
        <div className="flex items-center gap-3">
          <Avatar nombre={nombre} tam={44} />
          <div className="min-w-0">
            <h2 className="truncate text-[19px] font-semibold tracking-[-0.018em]">{nombre}</h2>
            <p className="truncate text-[12.5px] text-ink-2">
              Reporte del periodo · {rango.etiqueta}
              {agente ? ` · ${agente.canal} · ${agente.proceso}` : ''}
            </p>
          </div>
        </div>
      }
      pie={
        <div className="flex w-full items-center justify-between gap-2">
          <Boton tam="sm" icono={<FileText className="size-4" />} onClick={() => abrirPanel('ag', id)}>
            Ficha del ejecutivo
          </Boton>
          <Boton tam="sm" variante="primario" onClick={cerrarPanel}>
            Listo
          </Boton>
        </div>
      }
    >
      {evals.length === 0 ? (
        <p className="text-[13px] text-ink-2">Este ejecutivo no tiene evaluaciones en el periodo seleccionado.</p>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-1.5">
            <span className="tabular text-[12.5px] text-ink-2">{id}</span>
            {agente?.supervisor && <span className="text-[12.5px] text-ink-2">· Supervisor: {agente.supervisor}</span>}
            <SemaforoPill estado={semaforos.get(id)?.estado ?? 'sin-dato'} compacto className="ml-auto" />
          </div>

          <p className={cx('mb-4 rounded-[14px] px-3.5 py-3 text-[13.5px] leading-relaxed', todasEnMeta ? 'bg-good-soft text-good-ink' : 'bg-surface-2/70')}>
            Se evaluaron <strong>{evals.length}</strong> llamadas: <strong>{nMeta}</strong> en meta
            {perfectas > 0 && (
              <>
                {' '}
                (<strong>{perfectas}</strong> con 100 %)
              </>
            )}
            {criticos > 0 ? (
              <>
                {' '}
                y <strong>{criticos}</strong> con error crítico.
              </>
            ) : (
              ' y ninguna con error crítico.'
            )}
            {todasEnMeta && ' ¡Buen trabajo!'}
          </p>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Cifra etiqueta="Calidad promedio" valor={<Puntaje valor={prom} meta={cfg.meta} umbral={cfg.umbralRojo} grande />} pie={`Meta ${pct(cfg.meta, 0)}`} />
            <Cifra etiqueta="Evaluaciones" valor={evals.length} pie={perfectas ? `${perfectas} con 100 %` : undefined} />
            <Cifra etiqueta="En meta" valor={`${nMeta} de ${evals.length}`} pie={pct(nMeta / evals.length, 0)} tono={todasEnMeta ? 'bg-good-soft' : undefined} />
            <Cifra etiqueta="Errores críticos" valor={criticos} pie={criticos ? 'Requiere seguimiento' : 'Sin críticos'} tono={criticos ? 'bg-bad-soft' : undefined} />
          </div>

          <Seccion
            titulo={
              <span className="flex items-center gap-1.5">
                <ThumbsUp className="size-4 text-good-ink" /> Lo que hace bien
              </span>
            }
            accion={<Insignia tono="verde">{fortalezas.length} rubros</Insignia>}
          >
            <ListaRubros rubros={fortalezas} positivo vacio="Ningún rubro se cumplió en todas las evaluaciones del periodo." />
          </Seccion>

          <Seccion
            titulo={
              <span className="flex items-center gap-1.5">
                <TrendingDown className="size-4 text-bad-ink" /> Oportunidades de mejora
              </span>
            }
            accion={<Insignia tono={oportunidades.length ? 'ambar' : 'verde'}>{oportunidades.length} rubros</Insignia>}
          >
            <ListaRubros rubros={oportunidades} positivo={false} vacio="Ningún rubro con “No cumple” en el periodo." />
          </Seccion>

          <Seccion titulo={`Evaluaciones del periodo (${evals.length})`}>
            <Grupo>
              {evals.map((e) => (
                <FilaEvaluacion key={e.id} db={db} ev={e} />
              ))}
            </Grupo>
          </Seccion>
        </>
      )}
    </Hoja>
  )
}
