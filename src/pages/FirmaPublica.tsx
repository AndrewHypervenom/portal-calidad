import { useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import type { Documento } from '../lib/types'
import { MIN_MOTIVO_REPLICA, respuestaValida, type CampoDoc, type RubroDisputable } from '../documents/reglas'
import { Papel } from '../documents/Papel'
import { PadFirma } from '../documents/PadFirma'
import { SubirFirma } from '../documents/SubirFirma'
import { FIRMANTES, NOMBRE_DOC } from '../documents/plantillas'
import { Marca } from '../components/Layout'
import { AreaTexto, Campo, Cargando, Entrada, Segmentado, cx } from '../components/ui'

type Estado =
  | { fase: 'cargando' }
  | { fase: 'error'; mensaje: string }
  | { fase: 'listo'; doc: Documento; firmante: string; venceEn: string; preguntas: CampoDoc[]; pideAcuerdo: boolean; rubros: RubroDisputable[] }
  | { fase: 'firmado' }


export function FirmaPublica({ token }: { token: string }) {
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' })
  const [leido, setLeido] = useState(false)
  const [comentario, setComentario] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [metodo, setMetodo] = useState<'dibujo' | 'imagen'>('dibujo')
  const [respuestas, setRespuestas] = useState<Record<string, string>>({})
  const [acuerdo, setAcuerdo] = useState<'si' | 'no' | ''>('')
  const [disputados, setDisputados] = useState<string[]>([])

  useEffect(() => {
    fetch(`/api/firma-publica/${token}`, { cache: 'no-store' })
      .then(async (r) => {
        const c = await r.json()
        if (!r.ok) return setEstado({ fase: 'error', mensaje: c.error })
        const preguntas: CampoDoc[] = c.preguntas ?? []
        setRespuestas(Object.fromEntries(preguntas.map((p) => [p.id, c.doc.campos?.[p.id] ?? ''])))
        setEstado({ fase: 'listo', doc: c.doc, firmante: c.firmante, venceEn: c.venceEn, preguntas, pideAcuerdo: !!c.pideAcuerdo, rubros: c.rubros ?? [] })
      })
      .catch(() => setEstado({ fase: 'error', mensaje: 'No se pudo conectar con el portal. Intenta de nuevo en unos minutos.' }))
  }, [token])

  async function firmar(nombre: string, img: string) {
    setEnviando(true)
    setError('')
    try {
      const r = await fetch(`/api/firma-publica/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, img, comentario, metodo, respuestas, ...(pideAcuerdo ? { acuerdo: acuerdo === 'si', rubros: acuerdo === 'no' ? disputados : [] } : {}) }),
      })
      const c = await r.json()
      if (!r.ok) throw new Error(c.error)
      setEstado({ fase: 'firmado' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la firma.')
    } finally {
      setEnviando(false)
    }
  }

  const firmanteActual = estado.fase === 'listo' ? FIRMANTES[estado.doc.tipo].find((f) => f.id === estado.firmante) : undefined
  const nombreSugerido = estado.fase === 'listo' && firmanteActual ? (estado.doc.campos[firmanteActual.campoNombre] ?? '') : ''
  const preguntas = estado.fase === 'listo' ? estado.preguntas : []
  const pendientes = preguntas.filter((p) => !respuestaValida(p, respuestas[p.id] ?? ''))
  const pideAcuerdo = estado.fase === 'listo' && estado.pideAcuerdo
  const rubrosDoc = estado.fase === 'listo' ? estado.rubros : []
  const enDesacuerdo = pideAcuerdo && acuerdo === 'no'
  const faltaReplica = pideAcuerdo && (acuerdo === '' || (enDesacuerdo && ((rubrosDoc.length > 0 && disputados.length === 0) || comentario.trim().length < MIN_MOTIVO_REPLICA)))
  const listo = leido && pendientes.length === 0 && !faltaReplica
  const alternar = (clave: string) => setDisputados((d) => (d.includes(clave) ? d.filter((x) => x !== clave) : [...d, clave]))
  const varios = new Set(rubrosDoc.map((r) => r.evaluacionId)).size > 1
  const responder = (id: string, valor: string) => setRespuestas((r) => ({ ...r, [id]: valor }))

  return (
    <div className="min-h-dvh px-4 py-8">
      <div className="mx-auto flex max-w-[860px] flex-col gap-6">
        <header className="flex flex-col items-center gap-3 text-center">
          <Marca className="h-[26px]" />
          <div className="linea-marca h-[3px] w-16 rounded-full" aria-hidden />
          <h1 className="text-[22px] font-bold tracking-[-0.02em]">Firma de documento</h1>
        </header>

        {estado.fase === 'cargando' && <Cargando texto="Cargando el documento…" />}

        {estado.fase === 'error' && (
          <div className="mx-auto flex max-w-[460px] flex-col items-center gap-3 rounded-[22px] bg-elevated p-7 text-center shadow-pop">
            <AlertTriangle className="size-10 text-warn" />
            <p className="text-[15px] font-semibold">{estado.mensaje}</p>
          </div>
        )}

        {estado.fase === 'firmado' && (
          <div className="mx-auto flex max-w-[460px] flex-col items-center gap-3 rounded-[22px] bg-elevated p-7 text-center shadow-pop">
            <CheckCircle2 className="size-10 text-good-ink" />
            <p className="text-[16px] font-semibold">¡Listo! Tu firma quedó registrada.</p>
            <p className="text-[14px] text-ink-2">El área de Calidad ya fue notificada. Puedes cerrar esta página.</p>
          </div>
        )}

        {estado.fase === 'listo' && (
          <>
            <p className="text-center text-[14px] text-ink-2">
              Revisa tu <b>{NOMBRE_DOC[estado.doc.tipo]}</b> ({estado.doc.folio}). El enlace vence el{' '}
              {new Date(estado.venceEn).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' })}.
            </p>

            <div className="overflow-x-auto">
              <Papel doc={{ ...estado.doc, campos: { ...estado.doc.campos, ...respuestas } }} />
            </div>

            <section className="mx-auto flex w-full max-w-[560px] flex-col gap-4 rounded-[22px] bg-elevated p-6 shadow-pop">
              <label className="flex items-start gap-2.5 text-[14px]">
                <input type="checkbox" className="mt-1 size-4" checked={leido} onChange={(e) => setLeido(e.target.checked)} />
                <span>Leí el documento completo.</span>
              </label>

              {preguntas.length > 0 && (
                <div className="flex flex-col gap-3 border-t border-line pt-4">
                  <div>
                    <h2 className="text-[15px] font-semibold">Tus datos y respuestas</h2>
                    <p className="text-[13px] text-ink-2">Complétalos con tus palabras. Quedan escritos en el formato junto a tu firma.</p>
                  </div>
                  {preguntas.map((p) => (
                    <Campo key={p.id} etiqueta={p.id === 'cc' ? 'Número de cédula' : p.etiqueta} htmlFor={`p-${p.id}`} ayuda={p.id === 'cc' ? 'Solo números, sin puntos.' : undefined}>
                      {p.id === 'cc' ? (
                        <Entrada id={`p-${p.id}`} inputMode="numeric" autoComplete="off" maxLength={15} value={respuestas[p.id] ?? ''} onChange={(e) => responder(p.id, e.target.value)} />
                      ) : p.opciones ? (
                        <Segmentado<string>
                          completo
                          etiqueta={p.etiqueta}
                          valor={respuestas[p.id] ?? ''}
                          onChange={(v) => responder(p.id, v)}
                          opciones={p.opciones.map((o) => ({ valor: o, etiqueta: o }))}
                        />
                      ) : (
                        <AreaTexto id={`p-${p.id}`} rows={3} maxLength={2000} value={respuestas[p.id] ?? ''} onChange={(e) => responder(p.id, e.target.value)} />
                      )}
                    </Campo>
                  ))}
                </div>
              )}

              {pideAcuerdo && (
                <div className="flex flex-col gap-3 border-t border-line pt-4">
                  <div>
                    <h2 className="text-[15px] font-semibold">¿Estás de acuerdo con la evaluación?</h2>
                    <p className="text-[13px] text-ink-2">Tu firma confirma que recibiste la retroalimentación, aunque no estés de acuerdo.</p>
                  </div>
                  <Segmentado<'si' | 'no' | ''>
                    completo
                    etiqueta="¿Estás de acuerdo con la evaluación?"
                    valor={acuerdo}
                    onChange={setAcuerdo}
                    opciones={[
                      { valor: 'si', etiqueta: 'Sí, estoy de acuerdo' },
                      { valor: 'no', etiqueta: 'No estoy de acuerdo' },
                    ]}
                  />
                  {enDesacuerdo && rubrosDoc.length > 0 && (
                    <fieldset className="flex flex-col gap-1.5">
                      <legend className="mb-1.5 text-[13px] font-medium">Marca los rubros con los que no estás de acuerdo</legend>
                      {rubrosDoc.map((r) => {
                        const clave = `${r.evaluacionId}|${r.item}`
                        const marcado = disputados.includes(clave)
                        return (
                          <label key={clave} className={cx('flex cursor-pointer items-start gap-2.5 rounded-[12px] border px-3 py-2.5 text-[13.5px]', marcado ? 'border-bad bg-bad-soft' : 'border-line')}>
                            <input type="checkbox" className="mt-0.5 size-4" checked={marcado} onChange={() => alternar(clave)} />
                            <span>
                              {r.topico}
                              {varios && <span className="block text-[11.5px] text-ink-3">Evaluación {r.folio}</span>}
                            </span>
                          </label>
                        )
                      })}
                    </fieldset>
                  )}
                </div>
              )}

              <Campo
                etiqueta={enDesacuerdo ? '¿Por qué no estás de acuerdo? (obligatorio)' : 'Comentario u observación (opcional)'}
                htmlFor="comentario"
                ayuda={enDesacuerdo ? `Explica con detalle (mínimo ${MIN_MOTIVO_REPLICA} caracteres). El analista revisará tu réplica y te responderá.` : 'Quedará registrado junto a tu firma.'}
              >
                <AreaTexto id="comentario" rows={3} maxLength={1000} value={comentario} onChange={(e) => setComentario(e.target.value)} />
              </Campo>

              {error && <p className="text-[13px] text-bad-ink">{error}</p>}

              {listo ? (
                enviando ? (
                  <Cargando texto="Guardando tu firma…" />
                ) : (
                  <>
                    <Segmentado<'dibujo' | 'imagen'>
                      completo
                      etiqueta="Forma de firmar"
                      valor={metodo}
                      onChange={setMetodo}
                      opciones={[
                        { valor: 'dibujo', etiqueta: 'Dibujar firma' },
                        { valor: 'imagen', etiqueta: 'Subir imagen' },
                      ]}
                    />
                    {metodo === 'dibujo' ? (
                      <PadFirma
                        key="dibujo"
                        etiqueta={firmanteActual?.etiqueta ?? 'Firma'}
                        nombreInicial={nombreSugerido}
                        nombreFijo
                        onCancelar={() => setLeido(false)}
                        onGuardar={(nombre, img) => void firmar(nombre, img)}
                      />
                    ) : (
                      <SubirFirma
                        key="imagen"
                        etiqueta={firmanteActual?.etiqueta ?? 'Firma'}
                        nombreInicial={nombreSugerido}
                        nombreFijo
                        onCancelar={() => setLeido(false)}
                        onGuardar={(nombre, img) => void firmar(nombre, img)}
                      />
                    )}
                  </>
                )
              ) : (
                <p className="text-[13px] text-ink-3">
                  {pendientes.length
                    ? `Responde ${pendientes.length === 1 ? 'la pregunta' : `las ${pendientes.length} preguntas`} y marca la casilla para habilitar la firma.`
                    : pideAcuerdo && acuerdo === ''
                      ? 'Indica si estás de acuerdo con la evaluación y marca la casilla para habilitar la firma.'
                      : faltaReplica
                        ? 'Marca los rubros con los que no estás de acuerdo y explica por qué para habilitar la firma.'
                        : 'Marca la casilla para habilitar la firma.'}
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}