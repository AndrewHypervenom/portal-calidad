import { useState, type FormEvent } from 'react'
import { CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react'
import { iniciarSesion, useSesion } from '../lib/sesion'
import { RecuperarClave } from './RecuperarClave'

const BASE = import.meta.env.BASE_URL

export function Login() {
  const { error, aviso, errorEnlace } = useSesion()
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [verClave, setVerClave] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [vista, setVista] = useState<'login' | 'recuperar'>(errorEnlace ? 'recuperar' : 'login')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!correo || !clave) return
    setEnviando(true)
    await iniciarSesion(correo, clave)
    setEnviando(false)
  }

  if (vista === 'recuperar') return <RecuperarClave onVolver={() => setVista('login')} mensajeInicial={errorEnlace} />

  const campo =
    'h-11 w-full rounded-xl border border-white/15 bg-[#0f1211] px-3.5 text-[15px] text-[#f4f8f6] outline-none placeholder:text-[#6f7a79] focus:border-[#10d451] focus:ring-2 focus:ring-[#10d451]/25'

  return (
    <div
      className="flex min-h-dvh flex-col bg-[#e3f5e9] bg-no-repeat"
      style={{ backgroundImage: `url(${BASE}marca/linea.png)`, backgroundPosition: 'center 52%', backgroundSize: '100% auto' }}
    >
      <header className="shrink-0 px-6 pt-6 sm:px-12">
        <img src={`${BASE}marca/logo-preferencial.png`} alt="Positivo S+" draggable={false} className="h-6 w-auto select-none" />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-4">
        <form
          onSubmit={enviar}
          className="anim-escala flex w-full max-w-[400px] flex-col gap-4 rounded-[20px] border border-white/10 bg-[#151917] p-6 shadow-[0_24px_60px_rgba(11,26,18,0.28)] sm:p-8"
        >
          <div className="flex items-center gap-3">
            <img src={`${BASE}marca/isotipo.png`} alt="" draggable={false} className="h-8 w-auto select-none" />
            <div>
              <h1 className="text-[22px] leading-tight font-bold tracking-[-0.02em] text-[#f4f8f6]">Portal de Calidad</h1>
              <p className="text-[13.5px] text-[#a1adad]">Ingresa con tu correo corporativo</p>
            </div>
          </div>

          {aviso && (
            <div role="status" className="flex items-start gap-2.5 rounded-xl bg-[#10d451]/15 px-3.5 py-2.5 text-[13px] leading-snug text-[#7ef0a3]">
              <CheckCircle2 className="mt-px size-4 shrink-0" />
              <span>{aviso}</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="correo" className="text-[13px] font-medium text-[#c9d2cf]">
              Correo
            </label>
            <input
              id="correo"
              type="email"
              autoComplete="username"
              autoFocus
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              placeholder="nombre@positivosmais.com"
              className={campo}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor="clave" className="text-[13px] font-medium text-[#c9d2cf]">
                Contraseña
              </label>
              <button type="button" onClick={() => setVista('recuperar')} className="text-[13px] font-medium text-[#34db6b] hover:text-[#7ef0a3]">
                ¿La olvidaste?
              </button>
            </div>
            <div className="relative">
              <input
                id="clave"
                type={verClave ? 'text' : 'password'}
                autoComplete="current-password"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                className={`${campo} pr-12`}
              />
              <button
                type="button"
                onClick={() => setVerClave((v) => !v)}
                aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="absolute top-0 right-1 flex size-11 items-center justify-center text-[#a1adad] hover:text-[#f4f8f6]"
              >
                {verClave ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
              </button>
            </div>
            {error && <p className="text-[13px] text-[#ff8a8e]">{error}</p>}
          </div>

          <button
            type="submit"
            disabled={enviando || !correo || !clave}
            className="h-12 rounded-full bg-[#10d451] text-[16px] font-semibold text-[#04170a] transition-colors hover:bg-[#2ee06a] disabled:opacity-50"
          >
            {enviando ? 'Ingresando…' : 'Ingresar'}
          </button>

          <div className="flex items-start gap-2.5 rounded-xl bg-white/5 px-3.5 py-2.5 text-[12.5px] leading-snug text-[#a1adad]">
            <Lock className="mt-px size-4 shrink-0" />
            <span>La sesión se cierra al cerrar el navegador o tras 30 minutos sin actividad.</span>
          </div>
        </form>
      </main>

      <footer className="shrink-0 pb-5 text-center text-[12px] text-[#4f5a59]">Calidad · Prevención de Fraudes · Positivo S+</footer>
    </div>
  )
}