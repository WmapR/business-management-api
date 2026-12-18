import { useState } from 'react'
import type { FormEvent } from 'react'

import {
  UserRound,
  Mail,
  ShieldCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Building2,
  LogOut,
  Info,
} from 'lucide-react'

import axios from 'axios'

import { changePassword } from '../services/userService'

import type { User } from '../types/user'


interface Props {
  token: string
  user: User
  onLogout: () => void
}


const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 pr-12 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'


function errorMessage(error: unknown): string {

  if (axios.isAxiosError(error)) {

    const status = error.response?.status
    const detail = error.response?.data?.detail

    if (status === 401)
      return 'La sesión ha expirado.'

    if (status === 422)
      return 'Revisá los datos ingresados.'

    if (typeof detail === 'string') {

      const translations: Record<string, string> = {

        'Incorrect current password':
          'La contraseña actual es incorrecta.',

        'New password must be different':
          'La nueva contraseña debe ser diferente.',

      }

      return translations[detail] || detail
    }
  }

  return 'No se pudo cambiar la contraseña.'
}


interface PasswordFieldProps {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  disabled: boolean
  autoComplete: string
  minLength: number
}


function PasswordField({
  id,
  label,
  value,
  onChange,
  disabled,
  autoComplete,
  minLength,
}: PasswordFieldProps) {

  const [visible, setVisible] = useState(false)

  return (

    <div>

      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>

      <div className="relative">

        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          required
          minLength={minLength}
          maxLength={128}
          disabled={disabled}
          autoComplete={autoComplete}
          onChange={event =>
            onChange(event.target.value)
          }
          className={inputClass}
        />

        <button
          type="button"
          aria-label={
            visible
              ? 'Ocultar contraseña'
              : 'Mostrar contraseña'
          }
          onClick={() =>
            setVisible(previous => !previous)
          }
          className="absolute right-3 top-3 text-slate-400"
        >

          {visible
            ? <EyeOff size={18} />
            : <Eye size={18} />}

        </button>

      </div>

    </div>

  )
}


export default function SettingsPage({
  token,
  user,
  onLogout,
}: Props) {

  const [currentPassword, setCurrentPassword] =
    useState('')

  const [newPassword, setNewPassword] =
    useState('')

  const [confirmPassword, setConfirmPassword] =
    useState('')

  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')


  async function savePassword(event: FormEvent) {

    event.preventDefault()

    if (saving) return

    setError('')

    if (!currentPassword) {

      setError('Ingresá tu contraseña actual.')
      return
    }

    if (
      newPassword.length < 8 ||
      newPassword.length > 128
    ) {

      setError(
        'La contraseña debe tener entre 8 y 128 caracteres.'
      )

      return
    }

    if (newPassword === currentPassword) {

      setError(
        'La nueva contraseña debe ser diferente.'
      )

      return
    }

    if (newPassword !== confirmPassword) {

      setError('Las contraseñas no coinciden.')
      return
    }

    setSaving(true)

    try {

      await changePassword(token, {

        current_password: currentPassword,
        new_password: newPassword,

      })

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')

      onLogout()

    } catch (err) {

      setError(errorMessage(err))

    } finally {

      setSaving(false)
    }
  }


  return (

    <div className="space-y-6">

      {/* ENCABEZADO */}

      <div>

        <h1 className="text-3xl font-bold text-slate-900">
          Configuración
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Perfil personal, seguridad e información del sistema.
        </p>

      </div>


      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">

        {/* PERFIL */}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

          <div className="flex items-center gap-3 border-b border-slate-200 p-5">

            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <UserRound size={23} />
            </div>

            <div>

              <h2 className="font-semibold text-slate-900">
                Mi perfil
              </h2>

              <p className="text-sm text-slate-500">
                Información de tu cuenta.
              </p>

            </div>

          </div>


          <div className="space-y-6 p-6">

            <div className="flex items-center gap-4">

              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-600 text-2xl font-bold text-white">

                {user.username
                  .slice(0, 2)
                  .toUpperCase()}

              </div>

              <div>

                <h3 className="text-xl font-bold text-slate-900">
                  {user.username}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Cuenta #{user.id}
                </p>

              </div>

            </div>


            <div className="space-y-4">

              <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">

                <Mail
                  size={20}
                  className="text-slate-400"
                />

                <div className="min-w-0">

                  <p className="text-xs text-slate-500">
                    Correo electrónico
                  </p>

                  <p className="break-all font-medium text-slate-800">
                    {user.email}
                  </p>

                </div>

              </div>


              <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">

                <ShieldCheck
                  size={20}
                  className="text-violet-500"
                />

                <div>

                  <p className="text-xs text-slate-500">
                    Rol asignado
                  </p>

                  <p className="font-medium text-slate-800">

                    {user.role === 'admin'
                      ? 'Administrador'
                      : 'Usuario'}

                  </p>

                </div>

              </div>


              <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">

                <CheckCircle2
                  size={20}
                  className={
                    user.is_active
                      ? 'text-emerald-500'
                      : 'text-slate-400'
                  }
                />

                <div>

                  <p className="text-xs text-slate-500">
                    Estado de la cuenta
                  </p>

                  <p className="font-medium text-slate-800">

                    {user.is_active
                      ? 'Activa'
                      : 'Inactiva'}

                  </p>

                </div>

              </div>

            </div>


            <button
              disabled={saving}
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
            >
              <LogOut size={18} />
              Cerrar sesión
            </button>

          </div>

        </div>


        {/* SEGURIDAD */}

        <form
          onSubmit={savePassword}
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
        >

          <div className="flex items-center gap-3 border-b border-slate-200 p-5">

            <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
              <LockKeyhole size={23} />
            </div>

            <div>

              <h2 className="font-semibold text-slate-900">
                Cambiar contraseña
              </h2>

              <p className="text-sm text-slate-500">
                Seguridad de acceso al sistema.
              </p>

            </div>

          </div>


          <div className="space-y-5 p-6">

            {error && (

              <div className="flex items-center gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">

                <AlertCircle
                  size={19}
                  className="shrink-0"
                />

                {error}

              </div>

            )}


            <PasswordField
              id="current-password"
              label="Contraseña actual"
              value={currentPassword}
              onChange={setCurrentPassword}
              disabled={saving}
              autoComplete="current-password"
              minLength={1}
            />


            <PasswordField
              id="new-password"
              label="Nueva contraseña"
              value={newPassword}
              onChange={setNewPassword}
              disabled={saving}
              autoComplete="new-password"
              minLength={8}
            />


            <PasswordField
              id="confirm-password"
              label="Confirmar nueva contraseña"
              value={confirmPassword}
              onChange={setConfirmPassword}
              disabled={saving}
              autoComplete="new-password"
              minLength={8}
            />


            <div className="rounded-lg bg-slate-50 p-4 text-sm">

              <p className="mb-3 font-medium text-slate-700">
                Requisitos de contraseña
              </p>

              <div className="space-y-2">

                {[
                  {
                    label: 'Entre 8 y 128 caracteres',
                    valid:
                      newPassword.length >= 8 &&
                      newPassword.length <= 128,
                  },
                  {
                    label: 'Diferente de la contraseña actual',
                    valid:
                      newPassword.length > 0 &&
                      currentPassword.length > 0 &&
                      newPassword !== currentPassword,
                  },
                  {
                    label: 'Las contraseñas coinciden',
                    valid:
                      newPassword.length > 0 &&
                      newPassword === confirmPassword,
                  },
                ].map(item => (

                  <div
                    key={item.label}
                    className={`flex items-center gap-2 ${
                      item.valid
                        ? 'text-emerald-600'
                        : 'text-slate-400'
                    }`}
                  >

                    <CheckCircle2 size={16} />

                    {item.label}

                  </div>

                ))}

              </div>

            </div>


            <div className="flex items-start gap-3 rounded-lg border border-amber-100 bg-amber-50 p-3 text-sm text-amber-700">

              <Info
                size={20}
                className="shrink-0"
              />

              Al cambiar tu contraseña se invalidarán
              las sesiones anteriores. Deberás volver
              a iniciar sesión.

            </div>

          </div>


          <div className="flex justify-end border-t border-slate-200 p-5">

            <button
              type="submit"
              disabled={
                saving ||
                !currentPassword ||
                newPassword.length < 8 ||
                newPassword.length > 128 ||
                newPassword === currentPassword ||
                newPassword !== confirmPassword
              }
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >

              {saving
                ? <LoaderCircle size={18} className="animate-spin" />
                : <LockKeyhole size={18} />}

              Cambiar contraseña

            </button>

          </div>

        </form>

      </div>


      {/* INFORMACIÓN DEL SISTEMA */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="flex items-center gap-3 border-b border-slate-200 p-5">

          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <Building2 size={23} />
          </div>

          <div>

            <h2 className="font-semibold text-slate-900">
              Información del sistema
            </h2>

            <p className="text-sm text-slate-500">
              Business Management System
            </p>

          </div>

        </div>

        <div className="grid grid-cols-1 gap-6 p-6 sm:grid-cols-2 lg:grid-cols-4">

          {[
            ['Desarrollador', 'WMSI Software Solutions'],
            ['Versión del frontend', '1.0.0'],
            ['Backend', 'Python / FastAPI'],
            ['Base de datos', 'PostgreSQL'],
            ['Frontend', 'React / TypeScript'],
            ['Seguridad', 'JWT / Argon2'],
            ['Interfaz', 'Tailwind CSS'],
            ['Arquitectura', 'REST API'],
          ].map(([label, value]) => (

            <div key={label}>

              <p className="text-xs text-slate-500">
                {label}
              </p>

              <p className="mt-1 font-semibold text-slate-800">
                {value}
              </p>

            </div>

          ))}

        </div>

      </div>

    </div>

  )
}