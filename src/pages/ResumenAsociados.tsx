import { useMemo, useState } from 'react'
import { ChevronRight, Search, Users } from 'lucide-react'
import type { Agente, Evaluacion } from '../lib/types'
import { useVista } from '../lib/vista'
import { abrirPanel } from '../lib/router'
import { enMeta, promedio } from '../lib/analytics'
import { normalizar, num } from '../lib/format'
import { Avatar, EncabezadoTarjeta, Entrada, Puntaje, SemaforoPill, Tarjeta, Vacio, cx } from '../components/ui'

interface FilaAsociado {
  agente: Agente
  evals: Evaluacion[]
  promedio: number | null
  enMeta: number
  criticos: number
}

type Orden = 'peor' | 'mejor' | 'evaluaciones'

const POR_PAGINA = 10

export function TarjetaAsociados() {
  const { db, evals, cfg, semaforos, rango } = useVista()
  const [q, setQ] = useState('')
  const [orden, setOrden] = useState<Orden>('peor')
  const [todos, setTodos] = useState(false)

  const filas = useMemo(() => {
    const grupos = new Map<string, Evaluacion[]>()
    for (const e of evals) {
      const l = grupos.get(e.agenteId)
      if (l) l.push(e)
      else grupos.set(e.agenteId, [e])
    }
    const lista: FilaAsociado[] = []
    for (const [id, l] of grupos) {
      const agente = db.agentes.find((a) => a.id === id) ?? { id, nombre: l[0].agenteNombre, canal: l[0].canal, proceso: l[0].proceso, activo: false }
      lista.push({ agente, evals: l, promedio: promedio(l.map((e) => e.puntaje)), enMeta: l.filter((e) => enMeta(e, cfg)).length, criticos: l.filter((e) => e.critico).length })
    }
    return lista
  }, [evals, db.agentes, cfg])

  const visibles = useMemo(() => {
    const t = normalizar(q)
    const l = filas.filter((f) => !t || normalizar(`${f.agente.nombre} ${f.agente.id} ${f.agente.supervisor ?? ''}`).includes(t))
    const p = (f: FilaAsociado) => f.promedio ?? -1
    return l.sort((a, b) =>
      orden === 'peor' ? p(a) - p(b) || b.criticos - a.criticos : orden === 'mejor' ? p(b) - p(a) : b.evals.length - a.evals.length || p(a) - p(b),
    )
  }, [filas, q, orden])

  const mostrados = todos ? visibles : visibles.slice(0, POR_PAGINA)

  return (
    <Tarjeta className="overflow-hidden">
      <EncabezadoTarjeta
        titulo="Calidad por asociado"
        subtitulo={`${rango.etiqueta} · ${num(filas.length)} ejecutivos evaluados · clic en uno para ver su reporte del periodo`}
      />
      <div className="flex flex-wrap items-center gap-2 px-5 pb-3">
        <div className="w-full sm:w-[240px]">
          <Entrada prefijo={<Search className="size-4" />} placeholder="Buscar ejecutivo, ID o supervisor" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-1.5">
          {(
            [
              ['peor', 'Menor calidad'],
              ['mejor', 'Mayor calidad'],
              ['evaluaciones', 'Más evaluados'],
            ] as const
          ).map(([v, t]) => (
            <button
              key={v}
              onClick={() => setOrden(v)}
              className={cx('h-7 rounded-full px-3 text-[12.5px] font-medium transition-colors', orden === v ? 'bg-accent text-on-accent' : 'bg-fill-2 text-ink hover:bg-fill')}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {visibles.length === 0 ? (
        <Vacio icono={<Users />} titulo="Sin ejecutivos con estos filtros" className="border-t border-line py-8" />
      ) : (
        <div className="desplazable overflow-x-auto">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead>
              <tr className="border-t border-line text-left text-[12px] text-ink-2">
                <th className="py-2 pr-3 pl-5 font-medium">Ejecutivo</th>
                <th className="px-3 py-2 font-medium">Canal · proceso</th>
                <th className="px-3 py-2 text-right font-medium">Evaluaciones</th>
                <th className="px-3 py-2 font-medium">Calidad promedio</th>
                <th className="px-3 py-2 text-right font-medium">En meta</th>
                <th className="px-3 py-2 text-right font-medium">Críticos</th>
                <th className="px-3 py-2 font-medium">Semáforo</th>
                <th className="py-2 pr-5 pl-3" />
              </tr>
            </thead>
            <tbody>
              {mostrados.map((f) => (
                <tr key={f.agente.id} onClick={() => abrirPanel('rep', f.agente.id)} className="cursor-pointer border-t border-line hover:bg-hover">
                  <td className="py-2.5 pr-3 pl-5">
                    <div className="flex items-center gap-3">
                      <Avatar nombre={f.agente.nombre} tam={30} />
                      <div className="min-w-0">
                        <div className="truncate font-medium">{f.agente.nombre}</div>
                        <div className="truncate text-[12px] text-ink-2 tabular">{f.agente.id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-ink-2">
                    {f.agente.canal} · {f.agente.proceso}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular">{f.evals.length}</td>
                  <td className="px-3 py-2.5">
                    <Puntaje valor={f.promedio} meta={cfg.meta} umbral={cfg.umbralRojo} />
                  </td>
                  <td className="px-3 py-2.5 text-right tabular">
                    {f.enMeta} de {f.evals.length}
                  </td>
                  <td className={cx('px-3 py-2.5 text-right tabular', f.criticos > 0 && 'font-semibold text-bad-ink')}>{f.criticos}</td>
                  <td className="px-3 py-2.5">
                    <SemaforoPill estado={semaforos.get(f.agente.id)?.estado ?? 'sin-dato'} compacto />
                  </td>
                  <td className="py-2.5 pr-5 pl-3 text-right">
                    <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-accent-ink">
                      Reporte <ChevronRight className="size-4" />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {visibles.length > POR_PAGINA && (
        <div className="border-t border-line px-5 py-2.5">
          <button className="enlace text-[12.5px] font-medium" onClick={() => setTodos(!todos)}>
            {todos ? 'Ver menos' : `Ver los ${visibles.length} ejecutivos`}
          </button>
        </div>
      )}
    </Tarjeta>
  )
}
