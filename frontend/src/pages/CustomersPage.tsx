
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import axios from 'axios'

import {
  Users,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Mail,
  Phone,
  MapPin,
} from 'lucide-react'

import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from '../services/customerService'

import type {
  Customer,
  CustomerPayload,
} from '../types/customer'

interface CustomersPageProps {
  token: string
  isAdmin: boolean
}

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  address: '',
}

const PAGE_SIZE = 15

const inputClass =
  'w-full bg-white border border-slate-300 rounded-lg px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

function getErrorMessage(error: unknown): string {

  if (axios.isAxiosError(error)) {

    const status = error.response?.status
    const detail = error.response?.data?.detail

    if (status === 401) {
      return 'Tu sesión expiró. Volvé a iniciar sesión.'
    }

    if (status === 403) {
      return 'No tenés permisos para realizar esta operación.'
    }

    if (status === 404) {
      return 'El cliente no fue encontrado.'
    }

    if (status === 422) {
      return 'Revisá los datos ingresados en el formulario.'
    }

    if (typeof detail === 'string') {
      return detail
    }
  }

  return 'No se pudo completar la operación.'
}

export default function CustomersPage({
  token,
  isAdmin,
}: CustomersPageProps) {

  const [customers, setCustomers] =
    useState<Customer[]>([])

  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)

  const [search, setSearch] = useState('')
  const [activeOnly, setActiveOnly] = useState(true)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')

  const [refresh, setRefresh] = useState(0)

  const [modalOpen, setModalOpen] = useState(false)

  const [editing, setEditing] =
    useState<Customer | null>(null)

  const [deleting, setDeleting] =
    useState<Customer | null>(null)

  const [form, setForm] = useState(emptyForm)

  useEffect(() => {

    let active = true

    const timer = window.setTimeout(async () => {

      setLoading(true)
      setError('')

      try {

        const data = await getCustomers(token, {
          offset,
          limit: PAGE_SIZE,
          search: search.trim() || undefined,
          active_only: activeOnly,
        })

        if (!active) return

        setCustomers(data.items)
        setTotal(data.total)

      } catch (err) {

        if (active) {
          setError(getErrorMessage(err))
        }

      } finally {

        if (active) {
          setLoading(false)
        }

      }

    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
    }

  }, [token, offset, search, activeOnly, refresh])

  useEffect(() => {

    if (!success) return

    const timer = window.setTimeout(
      () => setSuccess(''),
      4000
    )

    return () => window.clearTimeout(timer)

  }, [success])

  function openCreate() {

    setEditing(null)
    setForm({ ...emptyForm })
    setFormError('')
    setModalOpen(true)

  }

  function openEdit(customer: Customer) {

    setEditing(customer)

    setForm({
      name: customer.name,
      email: customer.email ?? '',
      phone: customer.phone ?? '',
      address: customer.address ?? '',
    })

    setFormError('')
    setModalOpen(true)

  }

  function closeModal() {

    if (saving) return

    setModalOpen(false)
    setEditing(null)
    setFormError('')

  }

  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (saving) return

    setFormError('')

    if (form.name.trim().length < 2) {
      setFormError(
        'El nombre debe contener al menos dos caracteres.'
      )
      return
    }

    const payload: CustomerPayload = {
      name: form.name.trim(),
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
    }

    setSaving(true)

    try {

      if (editing) {

        await updateCustomer(
          token,
          editing.id,
          payload
        )

        setSuccess(
          'Cliente actualizado correctamente.'
        )

      } else {

        await createCustomer(token, payload)

        setSuccess(
          'Cliente registrado correctamente.'
        )

        setOffset(0)
        setSearch('')

      }

      setModalOpen(false)
      setEditing(null)
      setRefresh(value => value + 1)

    } catch (err) {

      setFormError(getErrorMessage(err))

    } finally {

      setSaving(false)

    }
  }

  async function handleDelete() {

    if (!deleting || saving || !isAdmin) return

    setSaving(true)
    setFormError('')

    try {

      await deleteCustomer(token, deleting.id)

      setSuccess(
        'Cliente desactivado correctamente.'
      )

      setDeleting(null)

      if (customers.length === 1 && offset > 0) {
        setOffset(
          value => Math.max(0, value - PAGE_SIZE)
        )
      }

      setRefresh(value => value + 1)

    } catch (err) {

      setFormError(getErrorMessage(err))

    } finally {

      setSaving(false)

    }
  }

  const currentPage =
    Math.floor(offset / PAGE_SIZE) + 1

  const totalPages =
    Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="space-y-6">

      {/* Encabezado */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Clientes
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            Administración de clientes del sistema
          </p>

        </div>

        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg text-sm font-semibold transition-colors"
        >
          <Plus size={19} />
          Nuevo cliente
        </button>

      </div>

      {/* Mensajes */}

      {success && (

        <div
          role="status"
          className="flex items-center gap-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl p-4 text-sm"
        >
          <CheckCircle2 size={20} />
          {success}
        </div>

      )}

      {error && (

        <div
          role="alert"
          className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm"
        >
          <AlertTriangle size={20} />
          {error}
        </div>

      )}

      {/* Listado */}

      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">

        <div className="p-5 border-b border-slate-100">

          <div className="flex items-center gap-3 mb-5">

            <div className="bg-blue-50 text-blue-600 rounded-lg p-3">
              <Users size={22} />
            </div>

            <div>

              <h2 className="font-bold text-slate-800">
                Listado de clientes
              </h2>

              <p className="text-xs text-slate-500 mt-1">
                {total} registros encontrados
              </p>

            </div>

          </div>

          <div className="flex flex-wrap items-center gap-3">

            <div className="relative flex-1 min-w-[220px]">

              <Search
                size={18}
                className="absolute left-3 top-3 text-slate-400"
              />

              <input
                type="search"
                aria-label="Buscar clientes"
                value={search}
                maxLength={200}
                onChange={event => {
                  setSearch(event.target.value)
                  setOffset(0)
                }}
                placeholder="Buscar por nombre, teléfono o correo..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-500"
              />

            </div>

            <select
              aria-label="Filtrar clientes por estado"
              value={activeOnly ? 'active' : 'all'}
              onChange={event => {
                setActiveOnly(
                  event.target.value === 'active'
                )
                setOffset(0)
              }}
              className="bg-white border border-slate-200 rounded-lg px-4 py-2.5 text-sm text-slate-600"
            >
              <option value="active">
                Solo activos
              </option>

              <option value="all">
                Todos los clientes
              </option>
            </select>

            <button
              aria-label="Actualizar clientes"
              title="Actualizar"
              onClick={() =>
                setRefresh(value => value + 1)
              }
              className="border border-slate-200 rounded-lg p-3 text-slate-500 hover:bg-slate-50"
            >
              <RefreshCw size={17} />
            </button>

          </div>

        </div>

        {/* Tabla */}

        <div className="overflow-x-auto">

          <table className="w-full text-sm">

            <thead className="bg-slate-50 text-slate-500">

              <tr>
                <th className="text-left px-5 py-4 font-medium">ID</th>
                <th className="text-left px-5 py-4 font-medium">Cliente</th>
                <th className="text-left px-5 py-4 font-medium">Contacto</th>
                <th className="text-left px-5 py-4 font-medium">Dirección</th>
                <th className="text-center px-5 py-4 font-medium">Estado</th>
                <th className="text-center px-5 py-4 font-medium">Acciones</th>
              </tr>

            </thead>

            <tbody>

              {loading ? (

                <tr>

                  <td colSpan={6} className="py-16">

                    <div className="flex items-center justify-center gap-3 text-slate-500">

                      <LoaderCircle
                        size={22}
                        className="animate-spin text-blue-600"
                      />

                      Cargando clientes...

                    </div>

                  </td>

                </tr>

              ) : error ? (

                <tr>
                  <td colSpan={6} className="text-center py-16 text-slate-500">
                    No se pudo cargar el listado.
                  </td>
                </tr>

              ) : customers.length === 0 ? (

                <tr>

                  <td colSpan={6} className="text-center py-16">

                    <Users
                      size={40}
                      className="mx-auto text-slate-300 mb-4"
                    />

                    <p className="font-medium text-slate-600">
                      No se encontraron clientes
                    </p>

                    <p className="text-xs text-slate-400 mt-2">
                      Agregá un cliente o modificá la búsqueda.
                    </p>

                  </td>

                </tr>

              ) : (

                customers.map(customer => (

                  <tr
                    key={customer.id}
                    className="border-t border-slate-100 hover:bg-slate-50 transition-colors"
                  >

                    <td className="px-5 py-4 text-slate-400">
                      #{customer.id}
                    </td>

                    <td className="px-5 py-4">

                      <div className="flex items-center gap-3">

                        <div className="w-10 h-10 shrink-0 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">

                          {customer.name
                            .charAt(0)
                            .toUpperCase()}

                        </div>

                        <div className="font-semibold text-slate-800">
                          {customer.name}
                        </div>

                      </div>

                    </td>

                    <td className="px-5 py-4">

                      <div className="space-y-1.5 text-xs text-slate-500">

                        {customer.email && (

                          <div className="flex items-center gap-2">
                            <Mail size={13} />
                            {customer.email}
                          </div>

                        )}

                        {customer.phone && (

                          <div className="flex items-center gap-2">
                            <Phone size={13} />
                            {customer.phone}
                          </div>

                        )}

                        {!customer.email &&
                         !customer.phone && '—'}

                      </div>

                    </td>

                    <td className="px-5 py-4 text-slate-500">

                      {customer.address ? (

                        <div className="flex items-center gap-2">
                          <MapPin size={15} className="shrink-0" />
                          {customer.address}
                        </div>

                      ) : '—'}

                    </td>

                    <td className="px-5 py-4 text-center">

                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                        customer.is_active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}>

                        <span className={`w-1.5 h-1.5 rounded-full ${
                          customer.is_active
                            ? 'bg-emerald-500'
                            : 'bg-slate-400'
                        }`} />

                        {customer.is_active
                          ? 'Activo'
                          : 'Inactivo'}

                      </span>

                    </td>

                    <td className="px-5 py-4">

                      <div className="flex items-center justify-center gap-2">

                        {customer.is_active && (

                          <button
                            onClick={() => openEdit(customer)}
                            title="Editar cliente"
                            aria-label={`Editar ${customer.name}`}
                            className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil size={17} />
                          </button>

                        )}

                        {isAdmin && customer.is_active && (

                          <button
                            onClick={() => {
                              setFormError('')
                              setDeleting(customer)
                            }}
                            title="Desactivar cliente"
                            aria-label={`Desactivar ${customer.name}`}
                            className="p-2 rounded-lg text-red-500 hover:bg-red-50"
                          >
                            <Trash2 size={17} />
                          </button>

                        )}

                        {!customer.is_active && (
                          <span className="text-slate-400">—</span>
                        )}

                      </div>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

        {/* Paginación */}

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-t border-slate-100">

          <p className="text-xs text-slate-500">

            Mostrando {total === 0 ? 0 : offset + 1}
            {' - '}
            {Math.min(offset + PAGE_SIZE, total)}
            {' de '}
            {total} clientes

          </p>

          <div className="flex items-center gap-3">

            <button
              aria-label="Página anterior"
              disabled={offset === 0 || loading}
              onClick={() =>
                setOffset(value =>
                  Math.max(0, value - PAGE_SIZE)
                )
              }
              className="border border-slate-200 rounded-lg p-2 text-slate-600 disabled:opacity-30"
            >
              <ChevronLeft size={18} />
            </button>

            <span className="text-xs text-slate-500">
              Página {currentPage} de {totalPages}
            </span>

            <button
              aria-label="Página siguiente"
              disabled={
                offset + PAGE_SIZE >= total || loading
              }
              onClick={() =>
                setOffset(value => value + PAGE_SIZE)
              }
              className="border border-slate-200 rounded-lg p-2 text-slate-600 disabled:opacity-30"
            >
              <ChevronRight size={18} />
            </button>

          </div>

        </div>

      </section>

      {/* Modal de alta y edición */}

      {modalOpen && (

        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">

          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-modal-title"
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
          >

            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">

              <div>

                <h2
                  id="customer-modal-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {editing
                    ? 'Editar cliente'
                    : 'Nuevo cliente'}
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  Completá los datos del cliente
                </p>

              </div>

              <button
                type="button"
                aria-label="Cerrar formulario"
                disabled={saving}
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={23} />
              </button>

            </div>

            <form onSubmit={handleSave}>

              <div className="p-6 space-y-5">

                <div>

                  <label
                    htmlFor="customer-name"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    Nombre o razón social *
                  </label>

                  <input
                    id="customer-name"
                    autoFocus
                    required
                    minLength={2}
                    maxLength={200}
                    value={form.name}
                    onChange={event =>
                      setForm({
                        ...form,
                        name: event.target.value,
                      })
                    }
                    placeholder="Nombre del cliente"
                    className={inputClass}
                  />

                </div>

                <div>

                  <label
                    htmlFor="customer-email"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    Correo electrónico
                  </label>

                  <input
                    id="customer-email"
                    type="email"
                    maxLength={255}
                    value={form.email}
                    onChange={event =>
                      setForm({
                        ...form,
                        email: event.target.value,
                      })
                    }
                    placeholder="cliente@empresa.com"
                    className={inputClass}
                  />

                </div>

                <div>

                  <label
                    htmlFor="customer-phone"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    Teléfono
                  </label>

                  <input
                    id="customer-phone"
                    type="tel"
                    maxLength={50}
                    value={form.phone}
                    onChange={event =>
                      setForm({
                        ...form,
                        phone: event.target.value,
                      })
                    }
                    placeholder="(299) 1234567"
                    className={inputClass}
                  />

                </div>

                <div>

                  <label
                    htmlFor="customer-address"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    Dirección
                  </label>

                  <textarea
                    id="customer-address"
                    rows={3}
                    maxLength={300}
                    value={form.address}
                    onChange={event =>
                      setForm({
                        ...form,
                        address: event.target.value,
                      })
                    }
                    placeholder="Domicilio, localidad y provincia"
                    className={inputClass}
                  />

                </div>

                {formError && (

                  <div
                    role="alert"
                    className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm"
                  >
                    {formError}
                  </div>

                )}

              </div>

              <div className="flex justify-end gap-3 px-6 py-5 border-t border-slate-100">

                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="px-5 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
                >

                  {saving ? (
                    <LoaderCircle
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <Save size={17} />
                  )}

                  {saving
                    ? 'Guardando...'
                    : 'Guardar cliente'}

                </button>

              </div>

            </form>

          </section>

        </div>

      )}

      {/* Confirmación de baja */}

      {deleting && (

        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4">

          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-customer-title"
            className="bg-white rounded-2xl shadow-xl w-full max-w-md p-7"
          >

            <div className="bg-red-50 text-red-500 rounded-xl w-14 h-14 flex items-center justify-center mb-5">
              <AlertTriangle size={28} />
            </div>

            <h2
              id="delete-customer-title"
              className="text-xl font-bold text-slate-900"
            >
              Desactivar cliente
            </h2>

            <p className="text-sm text-slate-500 mt-3 leading-relaxed">

              ¿Estás seguro de que querés desactivar a
              {' '}

              <strong className="text-slate-800">
                {deleting.name}
              </strong>

              ?

              El cliente dejará de estar disponible
              para nuevas operaciones, pero conservará
              su historial.

            </p>

            {formError && (

              <div role="alert" className="mt-4 bg-red-50 text-red-700 rounded-lg p-3 text-sm">
                {formError}
              </div>

            )}

            <div className="flex justify-end gap-3 mt-7">

              <button
                disabled={saving}
                onClick={() => {
                  setDeleting(null)
                  setFormError('')
                }}
                className="border border-slate-200 rounded-lg px-4 py-2.5 text-sm text-slate-600"
              >
                Cancelar
              </button>

              <button
                disabled={saving}
                onClick={handleDelete}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white rounded-lg px-4 py-2.5 text-sm font-medium disabled:opacity-50"
              >

                {saving ? (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Trash2 size={17} />
                )}

                Desactivar

              </button>

            </div>

          </section>

        </div>

      )}

    </div>
  )
}
