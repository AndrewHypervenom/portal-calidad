import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Copy, Link2, PenLine, RefreshCw } from 'lucide-react'
import type { Documento } from '../lib/types'
import { store, useDb } from '../lib/store'
import { useSesion } from '../lib/sesion'
import { fechaHora } from '../lib/dates'
import { avisar, confirmar } from '../components/feedback'
import { Boton, Insignia } from '../components/ui'
import { crearEnlace, firmarComoAnalista, listarEnlaces, revocarEnlace, type EnlaceFirma } from '../lib/firmas'
import { FIRMANTES, estadoFirmas, type Firmante } from './reglas'

const fecha = (iso: string) => new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })

interface Props {
  doc: Documento
  campos: Record<string, string>
  faltanCampos: boolean
}

export function FirmasDocumento({ doc, campos, faltanCampos }: Props) {
  const db = useDb()
  const { perfil } = useSesion()
  const evaluador = db.evaluaciones.find((e) => e.id === doc.evaluacionId)?.analistaId
  const soyEvaluador = !!perfil?.analista_id && perfil.analista_id === evaluador
  const [enlaces, setEnlaces] = useState<EnlaceFirma[]>([])
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [trabajando, setTrabajando] = useState<string | null>(null)
  const estado = estadoFirmas(doc)

  const cargar = useCallback(() => {
    listarEnlaces(doc.id)
      .then(setEnlaces)
      .catch(() => setEnlaces([]))
  }, [doc.id])

  useEffect(() => cargar(), [cargar, doc.actualizadoEn])

  async function generar(f: Firmante) {
    setTrabajando(f.id)
    try {
      const { url } = await crearEnlace(doc.id, f.id)
      setUrls((u) => ({ ...u, [f.id]: url }))
      cargar()
      const copiado = await navigator.clipboard.writeText(url).then(
        () => true,
        () => false,
      )
      avisar({
        tipo: 'exito',
        titulo: `Enlace de ${f.corto.toLowerCase()} generado`,
        texto: copiado ? 'Ya está copiado: pégalo en Teams o en un correo.' : 'Usa "Copiar" y compártelo.',
      })
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo generar el enlace', texto: err instanceof Error ? err.message : String(err) })
    } finally {
      setTrabajando(null)
    }
  }

  async function copiar(f: Firmante) {
    await navigator.clipboard.writeText(urls[f.id])
    avisar({ tipo: 'exito', titulo: 'Enlace copiado' })
  }

  async function anular(f: Firmante, e: EnlaceFirma) {
    const ok = await confirmar({ titulo: `Anular el enlace de ${f.corto.toLowerCase()}`, texto: 'Esa persona ya no podrá firmar con ese enlace. Puedes generar uno nuevo.', confirmar: 'Anular', peligro: true })
    if (!ok) return
    await revocarEnlace(e.id)
    setUrls(({ [f.id]: _, ...resto }) => resto)
    cargar()
  }

  async function firmarAnalista() {
    setTrabajando('analista')
    try {
      await firmarComoAnalista(doc.id)
      avisar({ tipo: 'exito', titulo: 'Firmaste el documento', texto: 'Se usó tu firma guardada.' })
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo firmar', texto: err instanceof Error ? err.message : String(err) })
    } finally {
      setTrabajando(null)
    }
  }

  async function quitarFirma(f: Firmante) {
    const ok = await confirmar({ titulo: 'Quitar esta firma', texto: 'Úsalo solo si la firma se capturó por error.', confirmar: 'Quitar', peligro: true })
    if (!ok) return
    const firmas = { ...(doc.firmas ?? {}) }
    delete firmas[f.id]
    await store.op('documento.guardar', { ...doc, campos, firmas })
  }

  return (
    <section>
      <h3 className="mb-2 text-[13px] font-semibold tracking-wide text-ink-2 uppercase">Firmas</h3>
      <div className="overflow-hidden rounded-[14px] bg-surface-2/70">
        {FIRMANTES[doc.tipo].map((f) => {
          const firma = doc.firmas?.[f.id]
          const nombre = (campos[f.campoNombre] ?? '').trim()
          const activo = enlaces.find((e) => e.firmante === f.id && e.estado === 'activo')
          const sinNombre = !f.analista && !nombre
          const bloqueo = doc.anulado
            ? 'Documento anulado'
            : faltanCampos
              ? 'Completa los campos marcados antes de firmar'
              : f.analista && !soyEvaluador
                ? 'Solo el analista que hizo la evaluación puede firmar'
                : sinNombre
                  ? `Escribe el nombre de ${f.corto.toLowerCase()} en el contenido`
                  : undefined

          return (
            <div key={f.id} className="flex flex-col gap-2 border-t border-line px-3.5 py-2.5 first:border-t-0">
              <div className="flex items-center gap-3">
                {firma ? <CheckCircle2 className="size-5 shrink-0 text-good-ink" /> : <PenLine className="size-5 shrink-0 text-ink-3" />}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-[13px] font-medium">
  <span className="min-w-0 truncate" title={f.etiqueta}>{f.corto}</span>
  {!f.obligatorio && <span className="shrink-0 text-[11.5px] font-normal text-ink-3">· Opcional</span>}
</p>
                  <p className="truncate text-[12px] text-ink-2">
                    {firma
                      ? `${firma.nombre} · ${fechaHora(firma.fecha)}${firma.via === 'enlace' ? ' · por enlace' : ''}${firma.metodo === 'imagen' ? ' (imagen subida)' : ''}${firma.metodo === 'guardada' ? ' · firma guardada' : ''}`
                      : nombre || 'Sin nombre'}
                  </p>
                  {firma?.comentario && <p className="mt-0.5 text-[12px] text-warn-ink">Comentario: {firma.comentario}</p>}
                </div>

                {firma ? (
                  !doc.anulado &&
                  !estado.completo && (
                    <button onClick={() => void quitarFirma(f)} className="text-[12px] font-medium text-ink-3 hover:text-bad-ink" title="Solo si la firma se capturó por error">
                      Quitar
                    </button>
                  )
                ) : f.analista ? (
                  <Boton tam="sm" variante="tinte" disabled={!!bloqueo || trabajando === 'analista'} title={bloqueo ?? 'Firmar con tu firma guardada'} onClick={() => void firmarAnalista()}>
                    Firmar
                  </Boton>
                ) : (
                  <Boton
                    tam="sm"
                    variante={activo ? 'secundario' : 'tinte'}
                    icono={activo ? <RefreshCw className="size-4" /> : <Link2 className="size-4" />}
                    disabled={!!bloqueo || trabajando === f.id}
                    title={bloqueo}
                    onClick={() => void generar(f)}
                  >
                    {activo ? 'Nuevo enlace' : 'Generar enlace'}
                  </Boton>
                )}
              </div>

              {!firma && activo && (
                <div className="ml-8 flex flex-wrap items-center gap-2 text-[12px] text-ink-2">
                  <Insignia tono="azul">Enlace activo</Insignia>
                  <span>
                    Vence {fecha(activo.venceEn)} · por {activo.creadoPor}
                  </span>
                  {urls[f.id] && (
                    <button onClick={() => void copiar(f)} className="inline-flex items-center gap-1 font-medium text-accent-ink hover:underline">
                      <Copy className="size-3.5" /> Copiar
                    </button>
                  )}
                  <button onClick={() => void anular(f, activo)} className="font-medium text-ink-3 hover:text-bad-ink">
                    Anular
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p className="mt-1.5 text-[11.5px] text-ink-3">
        Cada enlace es personal: vence en 48 h, sirve una sola vez y firma con el nombre escrito en el documento. Te llegará un aviso cuando firmen.
        {doc.tipo === 'retro' && ' Al firmar el colaborador se registra el feedback y la acción del plan (niveles 1 y 2).'}
      </p>
    </section>
  )
}