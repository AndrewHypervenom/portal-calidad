import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { BotonIcono } from './ui'

export function Modal({ titulo, onCerrar, children, ancho = 480 }: { titulo: string; onCerrar: () => void; children: ReactNode; ancho?: number }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar])

  return createPortal(
    <div className="anim-fundido fixed inset-0 z-[95] flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]" onMouseDown={onCerrar}>
      <div
        className="anim-escala w-full rounded-[22px] bg-elevated p-6 shadow-pop"
        style={{ maxWidth: ancho }}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={titulo}
      >
        <div className="mb-4 flex items-start justify-between gap-2">
          <h3 className="text-[17px] font-semibold">{titulo}</h3>
          <BotonIcono tam="sm" etiqueta="Cerrar" onClick={onCerrar}>
            <X className="size-4" />
          </BotonIcono>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
