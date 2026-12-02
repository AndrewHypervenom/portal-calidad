import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, CheckCircle2, Eye, EyeOff, PenLine, SquareCheckBig, Target } from 'lucide-react'
import { cambiarClave, cancelarRecuperacion, pedirRecuperacion } from '../lib/sesion'

const BASE = import.meta.env.BASE_URL
const MIN_CLAVE = 8

function PanelMarca({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh bg-white">
      <aside
        className="hidden w-[44%] max-w-[560px] shrink-0 flex-col gap-7 bg-[#0b0b0b] bg-no-repeat px-14 pt-14 text-white lg:flex"
        style={{ backgroundImage: `url(${BASE}marca/linea.png)`, backgroundPosition: 'left bottom 56px', backgroundSize: '140% auto' }}
      >
        <img src={`${BASE}marca/logo-preferencial-negativo.png`} alt="Positivo S+" draggable={false} className="h-[30px] w-auto self-start select-none" />
        <div className="mt-[8vh] flex flex-col gap-3.5">
          <p className="text-[13px] font-semibold tracking-[0.08em] text-[#10d451] uppercase">Portal de Calidad</p>
          <h2 className="text-[34px] leading-[1.15] font-bold tracking-[-0.02em]">Evaluaciones, planes y firmas en un solo lugar.</h2>
          <p className="text-[15px] text-[#c9d2cf]">Calidad · Prevención de Fraudes</p>
        </div>
        <ul className="flex flex-col gap-4 text-[15px] text-[#e0ebe7]">
          <li className="flex items-center gap-3">
            <SquareCheckBig className="size-5 text-[#10d451]" />
            Calificación automática con la cédula
          </li>
          <li className="flex items-center gap-3">
            <Target className="size-5 text-[#10d451]" />
            Planes de acción y reincidencia
          </li>
          <li className="flex items-center gap-3">
            <PenLine className="size-5 text-[#10d451]" />
            Firma digital por enlace
          </li>
        </ul>
      </aside>
      <main className="flex flex-1 items-center justify-center px-5 py-6">
        <div className="w-full max-w-[380px]">
          <img src={`${BASE}marca/logo-preferencial.png`} alt="Positivo S+" draggable={false} className="mb-8 h-6 w-auto select-none lg:hidden" />
          {children}
        </div>
      </main>
    </div>
  )
}

const campo =
  'h-12 w-full rounded-xl border border-[rgba(11,26,18,0.16)] bg-white px-3.5 text-[15px] text-[#0b0b0b] outline-none focus:border-[#10d451] focus:ring-2 focus:ring-[#10d451]/25'
const boton = 'h-[50px] w-full rounded-xl bg-[#10d451] text-[16px] font-semibold text-[#04170a] transition-colors hover:bg-[#0ec24a] disabled:opacity-50'

function Volver({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1.5 self-start text-[14px] font-medium text-[#087a30] hover:text-[#065c24]">
      <ArrowLeft className="size-4" />
      Volver al inicio de sesión
    </button>
  )
}

export function RecuperarClave({ onVolver, mensajeInicial }: { onVolver: () => void; mensajeInicial?: string | null }) {
  const [correo, setCorreo] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [error, setError] = useState<string | null>(mensajeInicial ?? null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!correo) return
    setEnviando(true)
    setError(null)
    const fallo = await pedirRecuperacion(correo)
    setEnviando(false)
    if (fallo) setError(fallo)
    else setEnviado(true)
  }

  return (
    <PanelMarca>
      <form onSubmit={enviar} className="flex flex-col gap-5">
        <Volver onClick={onVolver} />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#0b0b0b]">Recupera tu contraseña</h1>
          <p className="text-[15px] leading-normal text-[#4f5a59]">Escribe tu correo corporativo y te enviaremos un enlace para crear una nueva.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="r-correo" className="text-[13px] font-medium text-[#4f5a59]">
            Correo corporativo
          </label>
          <input id="r-correo" type="email" autoComplete="username" autoFocus value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="nombre@positivosmais.com" className={campo} />
        </div>
        {error && <p className="text-[13px] text-[#c4232a]">{error}</p>}
        <button type="submit" disabled={enviando || !correo} className={boton}>
          {enviando ? 'Enviando…' : enviado ? 'Enviar de nuevo' : 'Enviar enlace'}
        </button>
        {enviado && (
          <div role="status" className="flex items-start gap-2.5 rounded-xl bg-[rgba(18,176,76,0.12)] p-3.5 text-[13px] leading-normal text-[#0b7a34]">
            <CheckCircle2 className="mt-px size-[18px] shrink-0" />
            <span>Si el correo está registrado, te llegará un enlace en unos minutos. Revisa también la carpeta de correo no deseado. El enlace vence en 1 hora.</span>
          </div>
        )}
      </form>
    </PanelMarca>
  )
}

export function NuevaClave() {
  const [clave, setClave] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [ver, setVer] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const corta = clave.length > 0 && clave.length < MIN_CLAVE
  const distintas = confirmar.length > 0 && confirmar !== clave
  const valido = clave.length >= MIN_CLAVE && clave === confirmar

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!valido) return
    setGuardando(true)
    setError(await cambiarClave(clave))
    setGuardando(false)
  }

  return (
    <PanelMarca>
      <form onSubmit={guardar} className="flex flex-col gap-5">
        <Volver onClick={cancelarRecuperacion} />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#0b0b0b]">Crea tu nueva contraseña</h1>
          <p className="text-[15px] leading-normal text-[#4f5a59]">Usa al menos {MIN_CLAVE} caracteres. Después iniciarás sesión con ella.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="n-clave" className="text-[13px] font-medium text-[#4f5a59]">
            Nueva contraseña
          </label>
          <div className="relative">
            <input id="n-clave" type={ver ? 'text' : 'password'} autoComplete="new-password" autoFocus value={clave} onChange={(e) => setClave(e.target.value)} className={`${campo} pr-12`} />
            <button
              type="button"
              onClick={() => setVer((v) => !v)}
              aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute top-0.5 right-1 flex size-11 items-center justify-center text-[#626d6d] hover:text-[#0b0b0b]"
            >
              {ver ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
            </button>
          </div>
          {corta && <p className="text-[12.5px] text-[#8a5300]">Faltan {MIN_CLAVE - clave.length} caracteres.</p>}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="n-confirmar" className="text-[13px] font-medium text-[#4f5a59]">
            Confirma la contraseña
          </label>
          <input id="n-confirmar" type={ver ? 'text' : 'password'} autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} className={campo} />
          {distintas && <p className="text-[12.5px] text-[#c4232a]">Las contraseñas no coinciden.</p>}
        </div>
        {error && <p className="text-[13px] text-[#c4232a]">{error}</p>}
        <button type="submit" disabled={guardando || !valido} className={boton}>
          {guardando ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      </form>
    </PanelMarca>
  )
}