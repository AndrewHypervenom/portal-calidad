import { useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, Eye, EyeOff, KeyRound, PenLine, ShieldCheck, SquareCheckBig, Target } from 'lucide-react'
import { cambiarClave, cerrarCambioClave, cerrarSesion, claveTemporalIngresada, useSesion } from '../lib/sesion'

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

function Volver({ onClick, texto = 'Volver al inicio de sesión' }: { onClick: () => void; texto?: string }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1.5 self-start text-[14px] font-medium text-[#087a30] hover:text-[#065c24]">
      <ArrowLeft className="size-4" />
      {texto}
    </button>
  )
}

function CampoClave({ id, etiqueta, valor, onChange, ver, autoFocus, autoComplete }: { id: string; etiqueta: string; valor: string; onChange: (v: string) => void; ver: boolean; autoFocus?: boolean; autoComplete: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-[#4f5a59]">
        {etiqueta}
      </label>
      <input id={id} type={ver ? 'text' : 'password'} autoComplete={autoComplete} autoFocus={autoFocus} value={valor} onChange={(e) => onChange(e.target.value)} className={campo} />
    </div>
  )
}

export function RecuperarClave({ onVolver }: { onVolver: () => void }) {
  return (
    <PanelMarca>
      <div className="flex flex-col gap-5">
        <Volver onClick={onVolver} />
        <div className="flex flex-col gap-1.5">
          <span className="mb-1 flex size-11 items-center justify-center rounded-xl bg-[rgba(16,212,81,0.14)] text-[#087a30]">
            <ShieldCheck className="size-5" />
          </span>
          <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#0b0b0b]">Recupera tu contraseña</h1>
          <p className="text-[15px] leading-normal text-[#4f5a59]">Pide al administrador del portal que restablezca tu contraseña.</p>
        </div>
        <ol className="flex flex-col gap-3 text-[14px] leading-normal text-[#2a3332]">
          <li className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#0b0b0b] text-[12px] font-semibold text-white">1</span>
            El administrador te entrega una contraseña temporal.
          </li>
          <li className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#0b0b0b] text-[12px] font-semibold text-white">2</span>
            Inicias sesión con tu correo y esa contraseña.
          </li>
          <li className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-[#0b0b0b] text-[12px] font-semibold text-white">3</span>
            El portal te pide crear una contraseña nueva.
          </li>
        </ol>
        <button type="button" onClick={onVolver} className={boton}>
          Volver al inicio de sesión
        </button>
      </div>
    </PanelMarca>
  )
}

export function CambiarClave() {
  const { perfil } = useSesion()
  const obligatorio = !!perfil?.debeCambiarClave
  const temporal = obligatorio ? claveTemporalIngresada() : ''
  const [actual, setActual] = useState(temporal)
  const [clave, setClave] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [ver, setVer] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const corta = clave.length > 0 && clave.length < MIN_CLAVE
  const distintas = confirmar.length > 0 && confirmar !== clave
  const valido = !!actual && clave.length >= MIN_CLAVE && clave === confirmar

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!valido) return
    setGuardando(true)
    setError(await cambiarClave(actual, clave))
    setGuardando(false)
  }

  return (
    <PanelMarca>
      <form onSubmit={guardar} className="flex flex-col gap-5">
        {obligatorio ? <Volver onClick={() => void cerrarSesion()} /> : <Volver onClick={cerrarCambioClave} texto="Volver al portal" />}
        <div className="flex flex-col gap-1.5">
          <span className="mb-1 flex size-11 items-center justify-center rounded-xl bg-[rgba(16,212,81,0.14)] text-[#087a30]">
            <KeyRound className="size-5" />
          </span>
          <h1 className="text-[28px] font-bold tracking-[-0.02em] text-[#0b0b0b]">{obligatorio ? 'Crea tu nueva contraseña' : 'Cambia tu contraseña'}</h1>
          <p className="text-[15px] leading-normal text-[#4f5a59]">
            {obligatorio
              ? `Hola, ${perfil?.nombre.split(' ')[0]}. Entraste con una contraseña temporal: crea una propia para continuar. Usa al menos ${MIN_CLAVE} caracteres.`
              : `Usa al menos ${MIN_CLAVE} caracteres. Se cerrarán tus sesiones abiertas en otros equipos.`}
          </p>
        </div>
        {!temporal && <CampoClave id="c-actual" etiqueta={obligatorio ? 'Contraseña temporal' : 'Contraseña actual'} valor={actual} onChange={setActual} ver={ver} autoFocus autoComplete="current-password" />}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="c-nueva" className="text-[13px] font-medium text-[#4f5a59]">
            Nueva contraseña
          </label>
          <div className="relative">
            <input id="c-nueva" type={ver ? 'text' : 'password'} autoComplete="new-password" autoFocus={!!temporal} value={clave} onChange={(e) => setClave(e.target.value)} className={`${campo} pr-12`} />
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
          <CampoClave id="c-confirmar" etiqueta="Confirma la contraseña" valor={confirmar} onChange={setConfirmar} ver={ver} autoComplete="new-password" />
          {distintas && <p className="text-[12.5px] text-[#c4232a]">Las contraseñas no coinciden.</p>}
        </div>
        {error && <p className="text-[13px] text-[#c4232a]">{error}</p>}
        <button type="submit" disabled={guardando || !valido} className={boton}>
          {guardando ? 'Guardando…' : obligatorio ? 'Guardar y entrar' : 'Guardar contraseña'}
        </button>
      </form>
    </PanelMarca>
  )
}