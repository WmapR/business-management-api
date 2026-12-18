
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import axios from 'axios'

import {
  Package,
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
  Warehouse,
  Boxes,
  LockKeyhole,
} from 'lucide-react'

import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../services/productService'

import type {
  Product,
  ProductPayload,
} from '../types/product'

interface ProductsPageProps {
  token: string
  isAdmin: boolean
}

const PAGE_SIZE = 15

const emptyForm = {
  name: '',
  description: '',
  price: '',
  stock: '0',
}

const inputClass =
  'w-full bg-white border border-slate-300 rounded-lg px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-100 disabled:text-slate-500'

function formatMoney(value: string | number) {

  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value))

}

function formatNumber(value: number) {

  return new Intl.NumberFormat('es-AR').format(value)

}

function normalizePrice(value: string): string | null {

  const clean = value.trim().replace(/\s/g, '')

  // Formato argentino: 1.250.000,50
  const valid =
    /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/

  if (!valid.test(clean)) {
    return null
  }

  const normalized = clean
    .replace(/\./g, '')
    .replace(',', '.')

  const number = Number(normalized)

  if (
    !Number.isFinite(number) ||
    number < 0 ||
    number > 9999999999.99
  ) {
    return null
  }

  return number.toFixed(2)
}

function getStockStatus(product: Product) {

  if (!product.is_active) {

    return {
      label: 'Inactivo',
      color: 'bg-slate-100 text-slate-500',
      dot: 'bg-slate-400',
    }

  }

  if (product.stock === 0) {

    return {
      label: 'Sin stock',
      color: 'bg-red-50 text-red-700',
      dot: 'bg-red-500',
    }

  }

  if (product.stock <= 5) {

    return {
      label: 'Stock bajo',
      color: 'bg-amber-50 text-amber-700',
      dot: 'bg-amber-500',
    }

  }

  return {
    label: 'Disponible',
    color: 'bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  }
}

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
      return 'El producto no fue encontrado.'
    }

    if (status === 422) {
      return 'Revisá los datos ingresados.'
    }

    if (status === 409) {

      if (
        detail ===
        'Cannot deactivate a product with available stock'
      ) {
        return 'No se puede desactivar un producto que tiene stock disponible.'
      }

      if (
        detail ===
        'Cannot deactivate a product with confirmed orders'
      ) {
        return 'El producto está vinculado a pedidos confirmados.'
      }

      return 'La operación no es compatible con el estado actual del producto.'

    }

    if (typeof detail === 'string') {
      return detail
    }

  }

  return 'No se pudo completar la operación.'
}

export default function ProductsPage({
  token,
  isAdmin,
}: ProductsPageProps) {

  const [products, setProducts] =
    useState<Product[]>([])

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
    useState<Product | null>(null)

  const [deleting, setDeleting] =
    useState<Product | null>(null)

  const [form, setForm] = useState(emptyForm)

  useEffect(() => {

    let active = true

    const timer = window.setTimeout(async () => {

      setLoading(true)
      setError('')

      try {

        const data = await getProducts(token, {
          offset,
          limit: PAGE_SIZE,
          search: search.trim() || undefined,
          active_only: activeOnly,
        })

        if (!active) return

        if (
          offset > 0 &&
          offset >= data.total
        ) {

          setOffset(
            Math.max(
              0,
              Math.floor(
                (data.total - 1) / PAGE_SIZE
              ) * PAGE_SIZE
            )
          )

          return
        }

        setProducts(data.items)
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

  function openEdit(product: Product) {

    setEditing(product)

    setForm({
      name: product.name,
      description: product.description ?? '',
      price: Number(product.price).toLocaleString(
        'es-AR',
        {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }
      ),
      stock: String(product.stock),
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

    const price = normalizePrice(form.price)

    if (price === null) {

      setFormError(
        'Ingresá un precio válido. Ejemplo: 125.000,50.'
      )

      return
    }

    const stock = Number(form.stock)

    if (
      !editing &&
      isAdmin &&
      (
        form.stock.trim() === '' ||
        !Number.isInteger(stock) ||
        stock < 0 ||
        stock > 2147483647
      )
    ) {

      setFormError(
        'El stock debe ser un número entero válido, mayor o igual a cero.'
      )

      return
    }

    const payload: ProductPayload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      price,
    }

    setSaving(true)

    try {

      if (editing) {

        // No enviamos stock al editar.
        await updateProduct(
          token,
          editing.id,
          payload
        )

        setSuccess(
          'Producto actualizado correctamente.'
        )

      } else {

        await createProduct(token, {
          ...payload,
          stock: isAdmin ? stock : 0,
        })

        setSuccess(
          'Producto registrado correctamente.'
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

      await deleteProduct(token, deleting.id)

      setSuccess(
        'Producto desactivado correctamente.'
      )

      setDeleting(null)
      setRefresh(value => value + 1)

    } catch (err) {

      setFormError(getErrorMessage(err))

    } finally {

      setSaving(false)

    }
  }

  const activeProducts = products.filter(
    product => product.is_active
  )

  const pageStock = activeProducts.reduce(
    (sum, product) => sum + product.stock,
    0
  )

  const pageLowStock = activeProducts.filter(
    product => product.stock <= 5
  ).length

  const currentPage =
    Math.floor(offset / PAGE_SIZE) + 1

  const totalPages =
    Math.max(1, Math.ceil(total / PAGE_SIZE))

  const cards = [
    {
      label: 'Productos encontrados',
      value: formatNumber(total),
      icon: Package,
      color: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Stock en esta página',
      value: formatNumber(pageStock),
      icon: Warehouse,
      color: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Stock bajo en esta página',
      value: formatNumber(pageLowStock),
      icon: AlertTriangle,
      color: 'bg-amber-50 text-amber-600',
    },
  ]

  return (

    <div className="space-y-6">

      {/* Encabezado */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Productos
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            Administración del catálogo de productos
          </p>

        </div>

        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-lg text-sm font-semibold transition-colors"
        >
          <Plus size={19} />
          Nuevo producto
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

      {/* Indicadores */}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">

        {cards.map(({ label, value, icon: Icon, color }) => (

          <div
            key={label}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
          >

            <div className="flex items-center justify-between gap-3">

              <div>

                <p className="text-sm font-medium text-slate-500">
                  {label}
                </p>

                <p className="text-3xl font-bold text-slate-900 mt-3">
                  {loading || error ? '—' : value}
                </p>

              </div>

              <div className={`p-3 rounded-xl ${color}`}>
                <Icon size={24} />
              </div>

            </div>

          </div>

        ))}

      </div>

      {/* Listado de productos */}

      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">

        <div className="p-5 border-b border-slate-100">

          <div className="flex items-center gap-3 mb-5">

            <div className="bg-blue-50 text-blue-600 rounded-lg p-3">
              <Boxes size={23} />
            </div>

            <div>

              <h2 className="font-bold text-slate-800">
                Catálogo de productos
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
                aria-label="Buscar productos"
                value={search}
                maxLength={200}
                onChange={event => {
                  setSearch(event.target.value)
                  setOffset(0)
                }}
                placeholder="Buscar por nombre o descripción..."
                className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-500"
              />

            </div>

            <select
              aria-label="Filtrar productos"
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
                Todos los productos
              </option>

            </select>

            <button
              aria-label="Actualizar productos"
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

                <th className="text-left px-5 py-4 font-medium">
                  ID
                </th>

                <th className="text-left px-5 py-4 font-medium">
                  Producto
                </th>

                <th className="text-right px-5 py-4 font-medium">
                  Precio de venta
                </th>

                <th className="text-center px-5 py-4 font-medium">
                  Stock
                </th>

                <th className="text-center px-5 py-4 font-medium">
                  Estado
                </th>

                <th className="text-center px-5 py-4 font-medium">
                  Acciones
                </th>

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

                      Cargando productos...

                    </div>

                  </td>

                </tr>

              ) : error ? (

                <tr>

                  <td colSpan={6} className="text-center py-16 text-slate-500">
                    No se pudo cargar el catálogo.
                  </td>

                </tr>

              ) : products.length === 0 ? (

                <tr>

                  <td colSpan={6} className="text-center py-16">

                    <Package
                      size={42}
                      className="mx-auto text-slate-300 mb-4"
                    />

                    <p className="font-medium text-slate-600">
                      No se encontraron productos
                    </p>

                    <p className="text-xs text-slate-400 mt-2">
                      Registrá un producto o modificá la búsqueda.
                    </p>

                  </td>

                </tr>

              ) : (

                products.map(product => {

                  const stockStatus =
                    getStockStatus(product)

                  return (

                    <tr
                      key={product.id}
                      className="border-t border-slate-100 hover:bg-slate-50 transition-colors"
                    >

                      <td className="px-5 py-4 text-slate-400">
                        #{product.id}
                      </td>

                      <td className="px-5 py-4">

                        <div className="flex items-center gap-3">

                          <div className="w-11 h-11 shrink-0 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">

                            <Package size={21} />

                          </div>

                          <div>

                            <p className="font-semibold text-slate-800">
                              {product.name}
                            </p>

                            <p
                              title={product.description ?? ''}
                              className="text-xs text-slate-400 mt-1 max-w-[250px] truncate"
                            >
                              {product.description ||
                                'Sin descripción'}
                            </p>

                          </div>

                        </div>

                      </td>

                      <td className="px-5 py-4 text-right font-semibold text-slate-800 whitespace-nowrap">

                        {formatMoney(product.price)}

                      </td>

                      <td className="px-5 py-4 text-center">

                        <span className={`font-bold ${
                          !product.is_active
                            ? 'text-slate-400'
                            : product.stock === 0
                              ? 'text-red-600'
                              : product.stock <= 5
                                ? 'text-amber-600'
                                : 'text-slate-800'
                        }`}>

                          {formatNumber(product.stock)}

                        </span>

                      </td>

                      <td className="px-5 py-4 text-center">

                        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${stockStatus.color}`}>

                          <span className={`w-1.5 h-1.5 rounded-full ${stockStatus.dot}`} />

                          {stockStatus.label}

                        </span>

                      </td>

                      <td className="px-5 py-4">

                        <div className="flex items-center justify-center gap-2">

                          {product.is_active && (

                            <button
                              title="Editar producto"
                              aria-label={`Editar ${product.name}`}
                              onClick={() =>
                                openEdit(product)
                              }
                              className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                            >
                              <Pencil size={17} />
                            </button>

                          )}

                          {isAdmin && product.is_active && (

                            <button
                              disabled={product.stock > 0}
                              title={
                                product.stock > 0
                                  ? 'El producto tiene stock disponible'
                                  : 'Desactivar producto'
                              }
                              aria-label={`Desactivar ${product.name}`}
                              onClick={() => {
                                setFormError('')
                                setDeleting(product)
                              }}
                              className="p-2 rounded-lg text-red-500 hover:bg-red-50 disabled:text-slate-300 disabled:hover:bg-transparent"
                            >
                              <Trash2 size={17} />
                            </button>

                          )}

                          {!product.is_active && (

                            <span className="text-slate-400">
                              —
                            </span>

                          )}

                        </div>

                      </td>

                    </tr>

                  )

                })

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
            {total} productos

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
            aria-labelledby="product-modal-title"
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
          >

            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">

              <div>

                <h2
                  id="product-modal-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {editing
                    ? 'Editar producto'
                    : 'Nuevo producto'}
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  Completá los datos del producto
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
                    htmlFor="product-name"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    Nombre del producto *
                  </label>

                  <input
                    id="product-name"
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
                    placeholder="Ej. Motor eléctrico 5 HP"
                    className={inputClass}
                  />

                </div>

                <div>

                  <label
                    htmlFor="product-description"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    Descripción
                  </label>

                  <textarea
                    id="product-description"
                    rows={4}
                    maxLength={2000}
                    value={form.description}
                    onChange={event =>
                      setForm({
                        ...form,
                        description: event.target.value,
                      })
                    }
                    placeholder="Características y detalles del producto"
                    className={inputClass}
                  />

                </div>

                <div>

                  <label
                    htmlFor="product-price"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    Precio de venta (ARS) *
                  </label>

                  <div className="relative">

                    <span className="absolute left-4 top-3 text-slate-400">
                      $
                    </span>

                    <input
                      id="product-price"
                      type="text"
                      inputMode="decimal"
                      required
                      maxLength={20}
                      value={form.price}
                      onChange={event =>
                        setForm({
                          ...form,
                          price: event.target.value,
                        })
                      }
                      onBlur={() => {

                        const price =
                          normalizePrice(form.price)

                        if (price !== null) {

                          setForm(current => ({
                            ...current,
                            price: Number(price).toLocaleString(
                              'es-AR',
                              {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              }
                            ),
                          }))

                        }

                      }}
                      placeholder="125.000,00"
                      className={`${inputClass} pl-9`}
                    />

                  </div>

                  <p className="text-xs text-slate-400 mt-2">
                    Utilizá coma para los decimales.
                  </p>

                </div>

                <div>

                  <label
                    htmlFor="product-stock"
                    className="block text-sm font-medium text-slate-700 mb-2"
                  >
                    {editing
                      ? 'Stock disponible'
                      : 'Stock inicial'}
                  </label>

                  <input
                    id="product-stock"
                    type="number"
                    min={0}
                    max={2147483647}
                    step={1}
                    required={!editing && isAdmin}
                    disabled={Boolean(editing) || !isAdmin}
                    value={form.stock}
                    onChange={event =>
                      setForm({
                        ...form,
                        stock: event.target.value,
                      })
                    }
                    className={inputClass}
                  />

                  {editing ? (

                    <div className="flex items-start gap-2 bg-blue-50 text-blue-700 rounded-lg p-3 mt-3 text-xs">

                      <LockKeyhole
                        size={17}
                        className="shrink-0"
                      />

                      El stock se modifica únicamente mediante
                      movimientos de inventario o pedidos.

                    </div>

                  ) : !isAdmin ? (

                    <div className="flex items-start gap-2 bg-slate-100 text-slate-600 rounded-lg p-3 mt-3 text-xs">

                      <LockKeyhole
                        size={17}
                        className="shrink-0"
                      />

                      Solo los administradores pueden registrar
                      stock inicial.

                    </div>

                  ) : (

                    <p className="text-xs text-slate-400 mt-2">
                      El stock inicial generará un movimiento
                      de entrada en el inventario.
                    </p>

                  )}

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
                    : 'Guardar producto'}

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
            aria-labelledby="delete-product-title"
            className="bg-white rounded-2xl shadow-xl w-full max-w-md p-7"
          >

            <div className="bg-red-50 text-red-500 rounded-xl w-14 h-14 flex items-center justify-center mb-5">

              <AlertTriangle size={28} />

            </div>

            <h2
              id="delete-product-title"
              className="text-xl font-bold text-slate-900"
            >
              Desactivar producto
            </h2>

            <p className="text-sm text-slate-500 mt-3 leading-relaxed">

              ¿Estás seguro de que querés desactivar
              {' '}

              <strong className="text-slate-800">
                {deleting.name}
              </strong>

              ?

              El producto conservará su historial,
              pero dejará de estar disponible para
              nuevas operaciones.

            </p>

            {formError && (

              <div
                role="alert"
                className="mt-4 bg-red-50 text-red-700 rounded-lg p-3 text-sm"
              >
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
