
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import {
  Building2,
  UserRound,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  Layers3,
  BarChart3,
  LoaderCircle,
  Clock3,
} from 'lucide-react'

import axios from 'axios'

import {
  login,
  getCurrentUser,
} from '../services/authService'

import type { User } from '../services/authService'


interface LoginPageProps {
  onLogin: (user: User, token: string) => void
}


export default function LoginPage({
  onLogin,
}: LoginPageProps) {

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const [blockedUntil, setBlockedUntil] = useState(0)
  const [remaining, setRemaining] = useState(0)


  // ==========================================
  // RATE LIMIT COUNTDOWN
  // ==========================================

  useEffect(() => {

    if (!blockedUntil) return

    const timer = window.setInterval(() => {

      const seconds = Math.max(
        0,
        Math.ceil(
          (blockedUntil - Date.now()) / 1000,
        ),
      )

      setRemaining(seconds)

      if (seconds === 0) {
        setBlockedUntil(0)
      }

    }, 250)

    return () => window.clearInterval(timer)

  }, [blockedUntil])


  const countdown = `${String(
    Math.floor(remaining / 60),
  ).padStart(2, '0')}:${String(
    remaining % 60,
  ).padStart(2, '0')}`


  const isBlocked = remaining > 0


  // ==========================================
  // LOGIN
  // ==========================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {

    event.preventDefault()

    if (
      loading ||
      blockedUntil > Date.now()
    ) {
      return
    }

    setError('')
    setLoading(true)

    try {

      const result = await login(
        username.trim(),
        password,
      )

      const user = await getCurrentUser(
        result.access_token,
      )

      onLogin(
        user,
        result.access_token,
      )

    } catch (err) {

      if (axios.isAxiosError(err)) {

        const status = err.response?.status

        if (status === 429) {

          const raw = Number(
            err.response?.headers['retry-after'],
          )

          const seconds =
            Number.isFinite(raw) && raw > 0
              ? Math.ceil(raw)
              : 900

          setRemaining(seconds)

          setBlockedUntil(
            Date.now() + seconds * 1000,
          )

          setPassword('')

        } else if (status === 401) {

          setError(
            'Usuario o contraseña incorrectos.',
          )

        } else if (status === 403) {

          setError(
            'No tenés permisos para acceder al sistema.',
          )

        } else if (status === 422) {

          setError(
            'Verificá los datos ingresados.',
          )

        } else if (status === 503) {

          setError(
            'El servicio no está disponible temporalmente.',
          )

        } else {

          setError(
            'No se pudo conectar con el servicio.',
          )

        }

      } else {

        setError(
          'Ocurrió un error inesperado.',
        )

      }

    } finally {

      setLoading(false)

    }

  }


  // ==========================================
  // INTERFACE
  // ==========================================

  return (

    <main className="min-h-screen grid lg:grid-cols-2">

      {/* PANEL INSTITUCIONAL */}

      <section className="hidden lg:flex flex-col justify-between bg-slate-950 text-white p-16">

        <div className="flex items-center gap-4">

          <div className="bg-blue-600 rounded-xl p-3">
            <Building2 size={30} />
          </div>

          <div>

            <h1 className="text-xl font-bold">
              BUSINESS
            </h1>

            <p className="text-xs tracking-[0.3em] text-slate-400">
              MANAGEMENT
            </p>

          </div>

        </div>


        <div>

          <span className="text-blue-400 text-sm font-semibold tracking-widest">
            GESTIÓN EMPRESARIAL
          </span>

          <h2 className="text-5xl font-bold leading-tight mt-5">

            Tu negocio.

            <br />

            Todo bajo control.

          </h2>

          <p className="text-slate-400 text-lg mt-6 max-w-lg">

            Una plataforma integral para administrar
            clientes, productos, pedidos e inventario.

          </p>


          <div className="space-y-6 mt-12">

            {[
              {
                icon: Layers3,
                text: 'Gestión centralizada',
              },
              {
                icon: BarChart3,
                text: 'Indicadores en tiempo real',
              },
              {
                icon: ShieldCheck,
                text: 'Seguridad y control de acceso',
              },
            ].map(({ icon: Icon, text }) => (

              <div
                key={text}
                className="flex items-center gap-4 text-slate-300"
              >

                <div className="bg-slate-800 p-3 rounded-lg text-blue-400">

                  <Icon size={22} />

                </div>

                {text}

              </div>

            ))}

          </div>

        </div>


        <p className="text-sm text-slate-500">

          WMSI Software Solutions · Business Management

        </p>

      </section>


      {/* FORMULARIO DE ACCESO */}

      <section className="flex items-center justify-center bg-slate-50 p-8">

        <div className="w-full max-w-md">


          <div className="inline-flex bg-blue-600 text-white p-4 rounded-2xl mb-8">

            <Building2 size={32} />

          </div>


          <h2 className="text-3xl font-bold text-slate-900">

            Bienvenido

          </h2>


          <p className="text-slate-500 mt-2 mb-10">

            Ingresá tus credenciales para continuar.

          </p>


          <form
            onSubmit={handleSubmit}
            className="space-y-6"
          >


            {/* USUARIO */}

            <div>

              <label
                htmlFor="username"
                className="text-sm font-semibold text-slate-700"
              >

                Usuario

              </label>


              <div className="relative mt-2">

                <UserRound
                  size={19}
                  className="absolute left-4 top-4 text-slate-400"
                />

                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Ingresá tu usuario"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  disabled={loading || isBlocked}
                  className="w-full border border-slate-300 rounded-xl bg-white py-4 pl-12 pr-4 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:opacity-70"
                />

              </div>

            </div>


            {/* CONTRASEÑA */}

            <div>

              <label
                htmlFor="password"
                className="text-sm font-semibold text-slate-700"
              >

                Contraseña

              </label>


              <div className="relative mt-2">

                <LockKeyhole
                  size={19}
                  className="absolute left-4 top-4 text-slate-400"
                />

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Ingresá tu contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading || isBlocked}
                  className="w-full border border-slate-300 rounded-xl bg-white py-4 pl-12 pr-12 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:opacity-70"
                />


                <button
                  type="button"
                  aria-label={
                    showPassword
                      ? 'Ocultar contraseña'
                      : 'Mostrar contraseña'
                  }
                  onClick={() => setShowPassword(!showPassword)}
                  disabled={loading || isBlocked}
                  className="absolute right-4 top-4 text-slate-400 hover:text-slate-600 disabled:opacity-50"
                >

                  {showPassword ? (

                    <EyeOff size={20} />

                  ) : (

                    <Eye size={20} />

                  )}

                </button>

              </div>

            </div>


            {/* MENSAJES DE ERROR */}

            {error && (

              <div
                role="alert"
                className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm"
              >

                <div className="flex items-start gap-3">

                  <ShieldAlert
                    size={20}
                    className="shrink-0"
                  />

                  <span>{error}</span>

                </div>

              </div>

            )}


            {/* BLOQUEO TEMPORAL */}

            {isBlocked && (

              <div
                role="alert"
                className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-5"
              >

                <div className="flex items-center gap-3">

                  <ShieldAlert
                    size={23}
                    className="shrink-0"
                  />

                  <p className="font-semibold text-sm">

                    Acceso temporalmente bloqueado

                  </p>

                </div>


                <p className="mt-3 text-sm leading-relaxed">

                  Se alcanzó el límite de intentos de acceso.
                  Por seguridad, deberás esperar antes de
                  volver a iniciar sesión.

                </p>


                <div className="flex items-center justify-center gap-3 mt-5 bg-amber-100/70 rounded-xl py-4">

                  <Clock3 size={24} />

                  <span
                    role="timer"
                    aria-live="off"
                    className="text-3xl font-bold tabular-nums tracking-wider"
                  >

                    {countdown}

                  </span>

                </div>


                <p className="text-center text-xs mt-3 text-amber-700">

                  Tiempo restante para volver a intentar

                </p>

              </div>

            )}


            {/* BOTÓN DE ACCESO */}

            <button
              type="submit"
              disabled={loading || isBlocked}
              className="w-full flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl py-4 font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >

              {loading ? (

                <>

                  <LoaderCircle
                    className="animate-spin"
                    size={20}
                  />

                  Verificando...

                </>

              ) : isBlocked ? (

                <>

                  <LockKeyhole size={20} />

                  Acceso bloqueado

                </>

              ) : (

                <>

                  Iniciar sesión

                  <ArrowRight size={20} />

                </>

              )}

            </button>

          </form>


          {/* INFORMACIÓN DE SEGURIDAD */}

          <div className="flex justify-center items-center gap-2 text-slate-400 text-xs mt-10">

            <ShieldCheck size={16} />

            Acceso protegido mediante autenticación JWT

          </div>

        </div>

      </section>

    </main>

  )

}
