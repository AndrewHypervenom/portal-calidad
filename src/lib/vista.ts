import { useEffect, useMemo, useState } from 'react'
import type { DB } from './types'
import { useAnalistaPropio, useDb, useDbCompleta } from './store'
import { usePrefs } from './prefs'
import { hoyIso } from './dates'
import { deClaveTexto, filtrar, periodoInicial, resolverPeriodo, type Periodo } from './periodo'
import { derivarPlanes, type Derivados } from './plans'
import { semaforoAgentes } from './analytics'
import { calcularAlertas, resumenAlertas, type Alerta } from './alertas'

const memoAlertas = new WeakMap<DB, { clave: string; alertas: Alerta[] }>()
const memoPropios = new WeakMap<Derivados, { analistaId: string; d: Derivados }>()

export function derivadosPropios(d: Derivados, analistaId: string | null): Derivados {
  if (analistaId === null) return d
  const hit = memoPropios.get(d)
  if (hit && hit.analistaId === analistaId) return hit.d
  const mio = (id: string) => d.info.get(id)?.ev.analistaId === analistaId
  const propios: Derivados = {
    planes: d.planes.filter((p) => p.ev.analistaId === analistaId),
    info: new Map([...d.info].filter(([id]) => mio(id))),
    planPorEval: new Map([...d.planPorEval].filter(([, p]) => p.ev.analistaId === analistaId)),
    ordenadas: d.ordenadas.filter((e) => e.analistaId === analistaId),
  }
  memoPropios.set(d, { analistaId, d: propios })
  return propios
}

export function useDerivados(): Derivados {
  const completa = useDbCompleta()
  const propio = useAnalistaPropio()
  const hoy = hoyIso()
  return useMemo(() => derivadosPropios(derivarPlanes(completa, hoy), propio), [completa, hoy, propio])
}

export function useAlertas() {
  const db = useDb()
  const derivados = useDerivados()
  const hoy = hoyIso()
  const [minuto, setMinuto] = useState(() => Math.floor(Date.now() / 60000))
  useEffect(() => {
    const t = setInterval(() => setMinuto(Math.floor(Date.now() / 60000)), 30000)
    return () => clearInterval(t)
  }, [])
  return useMemo(() => {
    const clave = `${hoy}|${minuto}`
    let hit = memoAlertas.get(db)
    if (!hit || hit.clave !== clave) {
      hit = { clave, alertas: calcularAlertas(db, derivados, hoy, new Date(minuto * 60000)) }
      memoAlertas.set(db, hit)
    }
    return { alertas: hit.alertas, ...resumenAlertas(hit.alertas) }
  }, [db, derivados, hoy, minuto])
}

export function useVista() {
  const db = useDb()
  const completa = useDbCompleta()
  const prefs = usePrefs()
  const hoy = hoyIso()
  const periodo: Periodo = deClaveTexto(prefs.periodo) ?? periodoInicial(db.evaluaciones, hoy)
  const rango = resolverPeriodo(periodo, hoy, db.evaluaciones.reduce((m, e) => (e.fechaEvaluacion < m ? e.fechaEvaluacion : m), '9999'))
  const canal = prefs.canal
  const evals = useMemo(() => filtrar(db.evaluaciones, rango.desde, rango.hasta, canal), [db.evaluaciones, rango.desde, rango.hasta, canal])
  const evalsAnt = useMemo(
    () => (rango.anterior ? filtrar(db.evaluaciones, rango.anterior.desde, rango.anterior.hasta, canal) : []),
    [db.evaluaciones, rango.anterior, canal],
  )
  const derivados = useDerivados()
  const referencia = rango.hasta < hoy ? rango.hasta : hoy
  const agentesCanal = useMemo(() => db.agentes.filter((a) => canal === 'todos' || a.canal === canal), [db.agentes, canal])
  const semaforos = useMemo(() => semaforoAgentes(completa.evaluaciones, agentesCanal, referencia, db.config), [completa.evaluaciones, agentesCanal, referencia, db.config])
  const planesPeriodo = useMemo(
    () => derivados.planes.filter((p) => p.ev.fechaEvaluacion >= rango.desde && p.ev.fechaEvaluacion <= rango.hasta && (canal === 'todos' || p.ev.canal === canal)),
    [derivados.planes, rango.desde, rango.hasta, canal],
  )
  return { db, hoy, periodo, rango, canal, evals, evalsAnt, derivados, referencia, agentesCanal, semaforos, planesPeriodo, cfg: db.config }
}

export type Vista = ReturnType<typeof useVista>
