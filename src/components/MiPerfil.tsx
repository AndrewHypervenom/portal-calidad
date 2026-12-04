import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { KeyRound, Trash2, X } from 'lucide-react'
import { abrirCambioClave, useSesion } from '../lib/sesion'
import { NOMBRE_ROL } from '../lib/usuarios'
import { useDb } from '../lib/store'
import { borrarMiFirma, guardarMiFirma, obtenerMiFirma, type FirmaGuardada } from '../lib/firmas'
import { fechaHora } from '../lib/dates'
import { SubirFirma } from '../documents/SubirFirma'
import { avisar, confirmar } from './feedback'
import { Avatar, Boton, Cargando, Dato } from './ui'

export function MiPerfil({ onCerrar }: { onCerrar: () => void }) {
  const { perfil } = useSesion()
  const db = useDb()
  const [firma, setFirma] = useState<FirmaGuardada | null | undefined>(undefined)
  const [cambiando, setCambiando] = useState(false)
  const analista = db.analistas.find((a) => a.id === perfil?.analista_id)

  useEffect(() => {
    obtenerMiFirma()
      .then(setFirma)
      .catch(() => setFirma(null))
  }, [])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])

  async function guardar(png: string) {
    try {
      setFirma(await guardarMiFirma(png))
      setCambiando(false)
      avisar({ tipo: 'exito', titulo: 'Firma guardada' })
    } catch (err) {
      avisar({ tipo: 'error', titulo: 'No se pudo guardar la firma', texto: err instanceof Error ? err.message : String(err) })
    }
  }

  async function borrar() {
    const ok = await confirmar({ titulo: 'Borrar tu firma guardada', texto: 'Los documentos que ya firmaste no cambian. Para firmar nuevos tendrás que subirla otra vez.', confirmar: 'Borrar', peligro: true })
    if (!ok) return
    await borrarMiFirma()
    setFirma(null)
  }

  if (!perfil) return null

  return createPortal(
    <div className="anim-fundido fixed inset-0 z-[95] flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]" onMouseDown={onCerrar}>
      <div className="anim-escala w-full max-w-[520px] rounded-[22px] bg-elevated p-6 shadow-pop" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Mi perfil">
        <div className="mb-5 flex items-center gap-3">
          <Avatar nombre={perfil.nombre} tam={44} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[17px] font-semibold">{perfil.nombre}</h3>
            <p className="truncate text-[13px] text-ink-2">
              {perfil.correo} · {NOMBRE_ROL[perfil.rol]}
            </p>
          </div>
          <button onClick={onCerrar} aria-label="Cerrar" className="rounded-lg p-1.5 text-ink-3 hover:bg-hover hover:text-ink">
            <X className="size-5" />
          </button>
        </div>

        <Dato etiqueta="Analista vinculado" valor={analista?.nombre ?? 'Sin vincular'} className="mb-5" />
        <div className="mb-5 flex items-center justify-between rounded-[14px] bg-fill-2 px-4 py-3">
          <span className="text-[13px] text-ink-2">Contraseña</span>
          <Boton
            tam="sm"
            icono={<KeyRound className="size-4" />}
            onClick={() => {
              onCerrar()
              abrirCambioClave()
            }}
          >
            Cambiar contraseña
          </Boton>
        </div>
        <h4 className="mb-2 text-[13px] font-semibold tracking-wide text-ink-2 uppercase">Mi firma</h4>
        {!analista ? (
          <p className="text-[13px] text-ink-2">Tu usuario no está vinculado a un analista de calidad. Pide al administrador que lo vincule para poder guardar tu firma.</p>
        ) : firma === undefined ? (
          <Cargando texto="Cargando tu firma…" />
        ) : firma && !cambiando ? (
          <div className="flex flex-col gap-3">
            <div className="flex h-[140px] items-center justify-center rounded-[14px] bg-white p-4 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)]">
              <img src={firma.img} alt="Tu firma guardada" className="max-h-full max-w-full object-contain" />
            </div>
            <p className="text-[12px] text-ink-3">Actualizada {fechaHora(firma.actualizadoEn)}. Se usa solo en los documentos de tus evaluaciones.</p>
            <div className="flex justify-end gap-2">
              <Boton icono={<Trash2 className="size-4" />} onClick={() => void borrar()}>
                Borrar
              </Boton>
              <Boton variante="primario" onClick={() => setCambiando(true)}>
                Cambiar imagen
              </Boton>
            </div>
          </div>
        ) : (
          <SubirFirma nombreInicial={analista.nombre} nombreFijo etiqueta="Analista de calidad" onCancelar={() => (firma ? setCambiando(false) : onCerrar())} onGuardar={(_, png) => void guardar(png)} />
        )}
      </div>
    </div>,
    document.body,
  )
}