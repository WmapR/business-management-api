import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import {
  Users,
  UserPlus,
  ShieldCheck,
  UserRound,
  Search,
  RefreshCw,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
  Eye,
  EyeOff,
  Power,
} from 'lucide-react'

import axios from 'axios'

import {
  getUsers,
  registerUser,
  updateUserRole,
  updateUserStatus,
} from '../services/userService'

import type {
  User,
  UserRole,
} from '../types/user'


interface Props {
  token: string
  currentUser: User
  onLogout: () => void
}

type UserAction = {
  user: User
  type: 'role' | 'status'
}


const PAGE_SIZE = 15

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-50'


function formatDate(value: string) {

  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}


function errorMessage(error: unknown): string {

  if (axios.isAxiosError(error)) {

    const status = error.response?.status
    const detail = error.response?.data?.detail

    if (status === 401)
      return 'La sesión ha expirado.'

    if (status === 403)
      return 'No tenés permisos para esta operación.'

    if (status === 422)
      return 'Revisá los datos ingresados.'

    if (typeof detail === 'string') {

      if (
        detail.toLowerCase().includes('last') &&
        detail.toLowerCase().includes('admin')
      ) {

        return 'No se puede modificar el último administrador activo.'
      }

      const translations: Record<string, string> = {
        'Username or email already registered':
          'El usuario o correo electrónico ya está registrado.',

        'User not found':
          'Usuario no encontrado.',

        'Administrator access required':
          'Se requieren permisos de administrador.',
      }

      return translations[detail] || detail
    }
  }

  return 'No se pudo completar la operación.'
}


export default function UsersPage({
  token,
  currentUser,
  onLogout,
}: Props) {

  const [users, setUsers] = useState<User[]>([])

  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [search, setSearch] = useState('')
  const [refresh, setRefresh] = useState(0)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [formError, setFormError] = useState('')

  const [showCreate, setShowCreate] = useState(false)

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [action, setAction] =
    useState<UserAction | null>(null)


  // ==========================================
  // CARGAR USUARIOS
  // ==========================================

  useEffect(() => {

    let active = true

    async function loadUsers() {

      setLoading(true)
      setError('')

      try {

        const result = await getUsers(token, {
          offset,
          limit: PAGE_SIZE,
          search: search.trim() || undefined,
        })

        if (!active) return

        if (offset > 0 && offset >= result.total) {

          setOffset(
            Math.max(
              0,
              Math.floor(
                (result.total - 1) / PAGE_SIZE
              ) * PAGE_SIZE,
            ),
          )

          return
        }

        setUsers(result.items)
        setTotal(result.total)

      } catch (err) {

        if (active)
          setError(errorMessage(err))

      } finally {

        if (active)
          setLoading(false)
      }
    }

    const timer = window.setTimeout(
      () => void loadUsers(),
      250,
    )

    return () => {
      active = false
      window.clearTimeout(timer)
    }

  }, [token, offset, search, refresh])


  useEffect(() => {

    if (!success) return

    const timer = window.setTimeout(
      () => setSuccess(''),
      4000,
    )

    return () => window.clearTimeout(timer)

  }, [success])


  // ==========================================
  // NUEVO USUARIO
  // ==========================================

  function openCreate() {

    setUsername('')
    setEmail('')
    setPassword('')
    setShowPassword(false)
    setFormError('')
    setShowCreate(true)
  }


  function closeCreate() {

    setShowCreate(false)
    setPassword('')
    setShowPassword(false)
    setFormError('')
  }


  async function saveUser(event: FormEvent) {

    event.preventDefault()

    if (saving) return

    setFormError('')

    const cleanUsername = username.trim()
    const cleanEmail = email.trim()

    if (
      cleanUsername.length < 3 ||
      cleanUsername.length > 100 ||
      !/^[a-zA-Z0-9_.-]+$/.test(cleanUsername)
    ) {

      setFormError(
        'Ingresá un usuario válido de 3 a 100 caracteres.'
      )

      return
    }

    if (!cleanEmail || cleanEmail.length > 255) {

      setFormError('Ingresá un correo válido.')
      return
    }

    if (password.length < 8 || password.length > 128) {

      setFormError(
        'La contraseña debe tener entre 8 y 128 caracteres.'
      )

      return
    }

    setSaving(true)

    try {

      await registerUser(token, {
        username: cleanUsername,
        email: cleanEmail,
        password,
      })

      closeCreate()

      setSuccess('Usuario creado correctamente.')
      setSearch('')
      setOffset(0)
      setRefresh(previous => previous + 1)

    } catch (err) {

      setFormError(errorMessage(err))

    } finally {

      setSaving(false)
    }
  }


  // ==========================================
  // CAMBIAR ROL O ESTADO
  // ==========================================

  function openAction(
    user: User,
    type: 'role' | 'status',
  ) {

    setFormError('')
    setAction({ user, type })
  }


  async function executeAction() {

    if (!action || saving) return

    setSaving(true)
    setFormError('')

    try {

      let updatedUser: User

      if (action.type === 'role') {

        const newRole: UserRole =
          action.user.role === 'admin'
            ? 'user'
            : 'admin'

        updatedUser = await updateUserRole(
          token,
          action.user.id,
          newRole,
        )

      } else {

        updatedUser = await updateUserStatus(
          token,
          action.user.id,
          !action.user.is_active,
        )
      }

      setAction(null)

      if (
        updatedUser.id === currentUser.id &&
        (
          updatedUser.role !== currentUser.role ||
          updatedUser.is_active !== currentUser.is_active
        )
      ) {

        onLogout()
        return
      }

      setSuccess('Usuario actualizado correctamente.')

      setRefresh(previous => previous + 1)

    } catch (err) {

      setFormError(errorMessage(err))

    } finally {

      setSaving(false)
    }
  }


  const activeOnPage = users.filter(
    user => user.is_active
  ).length

  const adminsOnPage = users.filter(
    user => user.role === 'admin' && user.is_active
  ).length


  // ==========================================
  // INTERFAZ
  // ==========================================

  return (

    <div className="space-y-6">

      {/* ENCABEZADO */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-slate-900">
            Usuarios
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Administración de cuentas, roles y permisos.
          </p>

        </div>

        <div className="flex gap-2">

          <button
            disabled={loading || saving}
            onClick={() =>
              setRefresh(previous => previous + 1)
            }
            className={`${buttonClass} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50`}
          >
            <RefreshCw size={17} />
            Actualizar
          </button>

          <button
            disabled={saving}
            onClick={openCreate}
            className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
          >
            <UserPlus size={19} />
            Nuevo usuario
          </button>

        </div>

      </div>


      {/* MENSAJES */}

      {success && (

        <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">

          <CheckCircle2 size={20} />
          {success}

        </div>

      )}

      {error && (

        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">

          <AlertCircle size={20} />
          {error}

        </div>

      )}


      {/* INDICADORES */}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div>

            <p className="text-sm text-slate-500">
              Usuarios encontrados
            </p>

            <p className="mt-2 text-3xl font-bold text-slate-900">
              {loading || error ? '—' : total}
            </p>

          </div>

          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <Users size={26} />
          </div>

        </div>


        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div>

            <p className="text-sm text-slate-500">
              Activos en esta página
            </p>

            <p className="mt-2 text-3xl font-bold text-emerald-600">
              {loading || error ? '—' : activeOnPage}
            </p>

          </div>

          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
            <CheckCircle2 size={26} />
          </div>

        </div>


        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div>

            <p className="text-sm text-slate-500">
              Administradores activos en página
            </p>

            <p className="mt-2 text-3xl font-bold text-violet-600">
              {loading || error ? '—' : adminsOnPage}
            </p>

          </div>

          <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
            <ShieldCheck size={26} />
          </div>

        </div>

      </div>


      {/* LISTADO */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-5">

          <h2 className="font-semibold text-slate-800">
            Cuentas del sistema
          </h2>

          <div className="relative w-full sm:w-80">

            <Search
              size={18}
              className="absolute left-3 top-3 text-slate-400"
            />

            <input
              value={search}
              maxLength={200}
              aria-label="Buscar usuario"
              placeholder="Buscar usuario o correo..."
              onChange={event => {
                setSearch(event.target.value)
                setOffset(0)
                setLoading(true)
              }}
              className={`${inputClass} pl-10`}
            />

          </div>

        </div>


        {loading ? (

          <div className="flex justify-center p-16 text-blue-600">

            <LoaderCircle
              size={30}
              className="animate-spin"
            />

          </div>

        ) : error ? (

          <div className="p-12 text-center text-red-600">
            No se pudo cargar el listado.
          </div>

        ) : users.length === 0 ? (

          <div className="p-16 text-center text-slate-500">

            <Users
              size={40}
              className="mx-auto mb-3 text-slate-300"
            />

            No se encontraron usuarios.

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-slate-50 text-xs uppercase text-slate-500">

                <tr>
                  <th className="px-5 py-4">ID</th>
                  <th className="px-5 py-4">Usuario</th>
                  <th className="px-5 py-4">Correo</th>
                  <th className="px-5 py-4">Rol</th>
                  <th className="px-5 py-4">Estado</th>
                  <th className="px-5 py-4">Registro</th>
                  <th className="px-5 py-4 text-right">
                    Acciones
                  </th>
                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {users.map(user => (

                  <tr
                    key={user.id}
                    className="hover:bg-slate-50"
                  >

                    <td className="px-5 py-4 text-slate-500">
                      #{user.id}
                    </td>

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-3">

                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 font-semibold text-blue-600">

                          {user.username
                            .slice(0, 2)
                            .toUpperCase()}

                        </div>

                        <div>

                          <p className="font-semibold text-slate-800">
                            {user.username}
                          </p>

                          {user.id === currentUser.id && (

                            <p className="text-xs text-blue-500">
                              Tu cuenta
                            </p>

                          )}

                        </div>

                      </div>

                    </td>

                    <td className="px-5 py-4 text-slate-600">
                      {user.email}
                    </td>

                    <td className="px-5 py-4">

                      <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${
                        user.role === 'admin'
                          ? 'bg-violet-100 text-violet-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}>

                        {user.role === 'admin'
                          ? <ShieldCheck size={14} />
                          : <UserRound size={14} />}

                        {user.role === 'admin'
                          ? 'Administrador'
                          : 'Usuario'}

                      </span>

                    </td>

                    <td className="px-5 py-4">

                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                        user.is_active
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}>

                        {user.is_active
                          ? 'Activo'
                          : 'Inactivo'}

                      </span>

                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                      {formatDate(user.created_at)}
                    </td>

                    <td className="px-5 py-4">

                      <div className="flex justify-end gap-2">

                        <button
                          title="Cambiar rol"
                          aria-label={`Cambiar rol de ${user.username}`}
                          disabled={saving}
                          onClick={() =>
                            openAction(user, 'role')
                          }
                          className="rounded-lg p-2 text-violet-600 hover:bg-violet-50 disabled:opacity-50"
                        >
                          <ShieldCheck size={19} />
                        </button>

                        <button
                          title={
                            user.is_active
                              ? 'Desactivar cuenta'
                              : 'Activar cuenta'
                          }
                          aria-label={
                            user.is_active
                              ? `Desactivar ${user.username}`
                              : `Activar ${user.username}`
                          }
                          disabled={saving}
                          onClick={() =>
                            openAction(user, 'status')
                          }
                          className={`rounded-lg p-2 disabled:opacity-50 ${
                            user.is_active
                              ? 'text-red-600 hover:bg-red-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          <Power size={19} />
                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        )}


        {/* PAGINACIÓN */}

        <div className="flex items-center justify-between border-t border-slate-200 p-4">

          <span className="text-sm text-slate-500">

            {total === 0 ? 0 : offset + 1}

            {' – '}

            {Math.min(offset + PAGE_SIZE, total)}

            {' de '}

            {total} usuarios

          </span>

          <div className="flex gap-2">

            <button
              aria-label="Página anterior"
              disabled={offset === 0 || loading}
              onClick={() =>
                setOffset(previous =>
                  Math.max(0, previous - PAGE_SIZE)
                )
              }
              className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft size={18} />
            </button>

            <button
              aria-label="Página siguiente"
              disabled={
                offset + PAGE_SIZE >= total ||
                loading
              }
              onClick={() =>
                setOffset(previous =>
                  previous + PAGE_SIZE
                )
              }
              className="rounded-lg border border-slate-200 p-2 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight size={18} />
            </button>

          </div>

        </div>

      </div>


      {/* INFORMACIÓN DE SEGURIDAD */}

      <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-700">

        <ShieldCheck
          size={22}
          className="shrink-0"
        />

        <div>

          <p className="font-semibold">
            Seguridad de cuentas
          </p>

          <p className="mt-1 leading-relaxed">
            Los cambios de rol y estado invalidan las
            sesiones anteriores cuando se modifica la cuenta.
            El servidor protege al último administrador activo.
          </p>

        </div>

      </div>


      {/* MODAL NUEVO USUARIO */}

      {showCreate && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

          <form
            onSubmit={saveUser}
            role="dialog"
            aria-modal="true"
            aria-label="Nuevo usuario"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >

            <div className="flex items-center justify-between border-b border-slate-200 p-6">

              <div>

                <h2 className="text-xl font-bold text-slate-900">
                  Nuevo usuario
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Registrar una cuenta en el sistema.
                </p>

              </div>

              <button
                type="button"
                aria-label="Cerrar"
                disabled={saving}
                onClick={closeCreate}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>


            <div className="space-y-5 p-6">

              {formError && (

                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {formError}
                </div>

              )}


              <div>

                <label
                  htmlFor="new-username"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Nombre de usuario
                </label>

                <input
                  id="new-username"
                  value={username}
                  minLength={3}
                  maxLength={100}
                  pattern="[a-zA-Z0-9_.\-]+"
                  required
                  disabled={saving}
                  autoComplete="off"
                  onChange={event =>
                    setUsername(event.target.value)
                  }
                  className={inputClass}
                  placeholder="Ej.: operador01"
                />

              </div>


              <div>

                <label
                  htmlFor="new-email"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Correo electrónico
                </label>

                <input
                  id="new-email"
                  type="email"
                  value={email}
                  maxLength={255}
                  required
                  disabled={saving}
                  onChange={event =>
                    setEmail(event.target.value)
                  }
                  className={inputClass}
                  placeholder="usuario@empresa.com"
                />

              </div>


              <div>

                <label
                  htmlFor="new-password"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Contraseña
                </label>

                <div className="relative">

                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    minLength={8}
                    maxLength={128}
                    required
                    disabled={saving}
                    autoComplete="new-password"
                    onChange={event =>
                      setPassword(event.target.value)
                    }
                    className={`${inputClass} pr-12`}
                    placeholder="Mínimo 8 caracteres"
                  />

                  <button
                    type="button"
                    aria-label={
                      showPassword
                        ? 'Ocultar contraseña'
                        : 'Mostrar contraseña'
                    }
                    onClick={() =>
                      setShowPassword(previous => !previous)
                    }
                    className="absolute right-3 top-3 text-slate-400"
                  >

                    {showPassword
                      ? <EyeOff size={18} />
                      : <Eye size={18} />}

                  </button>

                </div>

              </div>


              <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-700">

                La cuenta se creará con rol Usuario.
                Posteriormente podrás asignarle permisos
                de administrador.

              </div>

            </div>


            <div className="flex justify-end gap-3 border-t border-slate-200 p-6">

              <button
                type="button"
                disabled={saving}
                onClick={closeCreate}
                className={`${buttonClass} border border-slate-200 text-slate-600`}
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={saving}
                className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
              >

                {saving && (

                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />

                )}

                Crear usuario

              </button>

            </div>

          </form>

        </div>

      )}


      {/* CONFIRMACIÓN DE CAMBIOS */}

      {action && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar cambio de usuario"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >

            <div className="mb-4 inline-flex rounded-full bg-amber-100 p-3 text-amber-600">

              <ShieldCheck size={28} />

            </div>

            <h2 className="text-xl font-bold text-slate-900">

              {action.type === 'role'
                ? 'Cambiar rol'
                : action.user.is_active
                  ? 'Desactivar cuenta'
                  : 'Activar cuenta'}

            </h2>

            <p className="mt-3 text-sm text-slate-600">

              Usuario: <strong>{action.user.username}</strong>

            </p>

            <p className="mt-3 text-sm leading-relaxed text-slate-500">

              {action.type === 'role'
                ? action.user.role === 'admin'
                  ? 'La cuenta perderá los permisos de administrador.'
                  : 'La cuenta tendrá acceso a las funciones de administración.'
                : action.user.is_active
                  ? 'La cuenta no podrá iniciar sesión hasta ser reactivada.'
                  : 'La cuenta volverá a estar habilitada para iniciar sesión.'}

            </p>

            {action.user.id === currentUser.id && (

              <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">

                Estás modificando tu propia cuenta.
                Si el cambio se realiza correctamente,
                se cerrará tu sesión.

              </div>

            )}

            {formError && (

              <div className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>

            )}

            <div className="mt-6 flex justify-end gap-3">

              <button
                disabled={saving}
                onClick={() => {
                  setAction(null)
                  setFormError('')
                }}
                className={`${buttonClass} border border-slate-200 text-slate-600`}
              >
                Volver
              </button>

              <button
                disabled={saving}
                onClick={() => void executeAction()}
                className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
              >

                {saving && (

                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />

                )}

                Confirmar cambio

              </button>

            </div>

          </div>

        </div>

      )}

    </div>

  )
}