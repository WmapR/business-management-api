import { useEffect, useState } from 'react'

import {
  Plus,
  ShoppingCart,
  RefreshCw,
  Eye,
  CheckCircle2,
  XCircle,
  X,
  Trash2,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  AlertCircle,
  Package,
} from 'lucide-react'

import axios from 'axios'

import {
  getOrders,
  getOrder,
  createOrder,
  confirmOrder,
  cancelOrder,
} from '../services/orderService'

import { getCustomers } from '../services/customerService'
import { getProducts } from '../services/productService'

import type {
  Order,
  OrderStatus,
  OrderItemCreate,
} from '../types/order'

import type { Customer } from '../types/customer'
import type { Product } from '../types/product'


interface Props {
  token: string
  isAdmin: boolean
}

const PAGE_SIZE = 15

const statusLabels: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmado',
  cancelled: 'Cancelado',
}

const statusStyles: Record<OrderStatus, string> = {
  pending: 'bg-amber-100 text-amber-700',
  confirmed: 'bg-emerald-100 text-emerald-700',
  cancelled: 'bg-red-100 text-red-700',
}

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-50'

function money(value: string | number) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
  }).format(Number(value))
}

function formatDate(value: string | null) {
  if (!value) return '—'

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

      const translations: Record<string, string> = {
        'Insufficient stock': 'Stock insuficiente.',
        'Customer unavailable': 'El cliente no está disponible.',
        'Product unavailable': 'El producto no está disponible.',
        'Stock limit exceeded': 'Se superó el límite de stock.',
        'Order not found': 'Pedido no encontrado.',
        'Customer not found': 'Cliente no encontrado.',
        'Product not found': 'Producto no encontrado.',
      }

      return translations[detail] || detail
    }
  }

  return 'No se pudo completar la operación.'
}


export default function OrdersPage({
  token,
  isAdmin,
}: Props) {

  const [orders, setOrders] = useState<Order[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [products, setProducts] = useState<Product[]>([])

  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)

  const [statusFilter, setStatusFilter] =
    useState<OrderStatus | ''>('')

  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(true)
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState('')

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showCreate, setShowCreate] = useState(false)
  const [selectedOrder, setSelectedOrder] =
    useState<Order | null>(null)

  const [customerId, setCustomerId] = useState(0)
  const [productId, setProductId] = useState(0)
  const [quantity, setQuantity] = useState(1)

  const [items, setItems] =
    useState<OrderItemCreate[]>([])

  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [action, setAction] = useState<{
    order: Order
    type: 'confirm' | 'cancel'
  } | null>(null)


  // ==========================================
  // CARGAR CLIENTES Y PRODUCTOS
  // ==========================================

  useEffect(() => {

    let active = true

    async function loadCatalogs() {

      setCatalogLoading(true)
      setCatalogError('')

      try {

        const customerList: Customer[] = []
        const productList: Product[] = []

        let customerOffset = 0
        let productOffset = 0

        while (true) {

          const result = await getCustomers(token, {
            offset: customerOffset,
            limit: 100,
            active_only: false,
          })

          customerList.push(...result.items)

          customerOffset += result.items.length

          if (
            result.items.length === 0 ||
            customerOffset >= result.total
          ) break
        }

        while (true) {

          const result = await getProducts(token, {
            offset: productOffset,
            limit: 100,
            active_only: false,
          })

          productList.push(...result.items)

          productOffset += result.items.length

          if (
            result.items.length === 0 ||
            productOffset >= result.total
          ) break
        }

        if (active) {
          setCustomers(customerList)
          setProducts(productList)
        }

      } catch (err) {

        if (active)
          setCatalogError(errorMessage(err))

      } finally {

        if (active)
          setCatalogLoading(false)
      }
    }

    void loadCatalogs()

    return () => {
      active = false
    }

  }, [token, refresh])


  // ==========================================
  // CARGAR PEDIDOS
  // ==========================================

  useEffect(() => {

    let active = true

    async function loadOrders() {

      setLoading(true)
      setError('')

      try {

        const result = await getOrders(token, {
          offset,
          limit: PAGE_SIZE,
          order_status: statusFilter || undefined,
        })

        if (!active) return

        if (
          offset > 0 &&
          offset >= result.total
        ) {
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

        setOrders(result.items)
        setTotal(result.total)

      } catch (err) {

        if (active)
          setError(errorMessage(err))

      } finally {

        if (active)
          setLoading(false)
      }
    }

    void loadOrders()

    return () => {
      active = false
    }

  }, [token, offset, statusFilter, refresh])


  useEffect(() => {

    if (!success) return

    const timer = window.setTimeout(
      () => setSuccess(''),
      4000,
    )

    return () => window.clearTimeout(timer)

  }, [success])


  // ==========================================
  // FUNCIONES AUXILIARES
  // ==========================================

  function customerName(id: number) {

    return customers.find(
      customer => customer.id === id
    )?.name || `Cliente #${id}`
  }

  function productName(id: number) {

    return products.find(
      product => product.id === id
    )?.name || `Producto #${id}`
  }

  function productPrice(id: number) {

    return Number(
      products.find(
        product => product.id === id
      )?.price || 0
    )
  }

  const estimatedTotal = items.reduce(
    (sum, item) =>
      sum +
      productPrice(item.product_id) *
      item.quantity,
    0,
  )


  // ==========================================
  // NUEVO PEDIDO
  // ==========================================

  function openCreate() {

    setCustomerId(0)
    setProductId(0)
    setQuantity(1)
    setItems([])
    setFormError('')
    setShowCreate(true)
  }

  function addItem() {

    setFormError('')

    if (!productId) {
      setFormError('Seleccioná un producto.')
      return
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 100000
    ) {
      setFormError(
        'La cantidad debe estar entre 1 y 100.000.'
      )
      return
    }

    const existing = items.find(
      item => item.product_id === productId
    )

    if (existing) {

      if (existing.quantity + quantity > 100000) {
        setFormError('Cantidad máxima superada.')
        return
      }

      setItems(previous =>
        previous.map(item =>
          item.product_id === productId
            ? {
                ...item,
                quantity: item.quantity + quantity,
              }
            : item
        )
      )

    } else {

      if (items.length >= 100) {
        setFormError(
          'El pedido admite hasta 100 productos.'
        )
        return
      }

      setItems(previous => [
        ...previous,
        {
          product_id: productId,
          quantity,
        },
      ])
    }

    setProductId(0)
    setQuantity(1)
  }

  function removeItem(id: number) {

    setItems(previous =>
      previous.filter(
        item => item.product_id !== id
      )
    )
  }

  async function saveOrder() {

    setFormError('')

    if (!customerId) {
      setFormError('Seleccioná un cliente.')
      return
    }

    if (items.length === 0) {
      setFormError('Agregá al menos un producto.')
      return
    }

    setSaving(true)

    try {

      await createOrder(token, {
        customer_id: customerId,
        items,
      })

      setShowCreate(false)
      setSuccess('Pedido creado correctamente.')
      setStatusFilter('')
      setOffset(0)
      setRefresh(previous => previous + 1)

    } catch (err) {

      setFormError(errorMessage(err))

    } finally {

      setSaving(false)
    }
  }


  // ==========================================
  // DETALLE DEL PEDIDO
  // ==========================================

  async function openDetail(id: number) {

    setSaving(true)
    setError('')

    try {

      const result = await getOrder(token, id)

      setSelectedOrder(result)

    } catch (err) {

      setError(errorMessage(err))

    } finally {

      setSaving(false)
    }
  }


  // ==========================================
  // CONFIRMAR / CANCELAR
  // ==========================================

  async function executeAction() {

    if (!action) return

    setSaving(true)
    setError('')
    setFormError('')

    try {

      const result =
        action.type === 'confirm'
          ? await confirmOrder(
              token,
              action.order.id,
            )
          : await cancelOrder(
              token,
              action.order.id,
            )

      setSuccess(
        action.type === 'confirm'
          ? 'Pedido confirmado correctamente.'
          : 'Pedido cancelado correctamente.'
      )

      setSelectedOrder(previous =>
        previous?.id === result.id
          ? result
          : previous
      )

      setAction(null)
      setRefresh(previous => previous + 1)

    } catch (err) {

      setFormError(errorMessage(err))

    } finally {

      setSaving(false)
    }
  }


  // ==========================================
  // INTERFAZ
  // ==========================================

  return (

    <div className="space-y-6">

      {/* ENCABEZADO */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-slate-900">
            Pedidos
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Gestión de ventas y órdenes de clientes.
          </p>

        </div>

        <div className="flex gap-2">

          <button
            className={`${buttonClass} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50`}
            onClick={() =>
              setRefresh(previous => previous + 1)
            }
            disabled={loading || catalogLoading}
          >
            <RefreshCw size={17} />
            Actualizar
          </button>

          <button
            className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
            onClick={openCreate}
            disabled={catalogLoading || !!catalogError || saving}
          >
            <Plus size={18} />
            Nuevo pedido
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

      {(error || catalogError) && (
        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={20} />
          {error || catalogError}
        </div>
      )}


      {/* INDICADOR */}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

        <div className="flex items-center gap-4">

          <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
            <ShoppingCart size={26} />
          </div>

          <div>
            <p className="text-sm text-slate-500">
              Pedidos encontrados
            </p>

            <p className="text-3xl font-bold text-slate-900">
              {total}
            </p>
          </div>

        </div>

      </div>


      {/* TABLA */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">

          <h2 className="font-semibold text-slate-800">
            Listado de pedidos
          </h2>

          <select
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm"
            value={statusFilter}
            onChange={event => {
              setStatusFilter(
                event.target.value as OrderStatus | ''
              )
              setOffset(0)
            }}
          >
            <option value="">Todos los estados</option>
            <option value="pending">Pendientes</option>
            <option value="confirmed">Confirmados</option>
            <option value="cancelled">Cancelados</option>
          </select>

        </div>

        {loading ? (

          <div className="flex justify-center p-16 text-blue-600">
            <LoaderCircle
              size={30}
              className="animate-spin"
            />
          </div>

        ) : orders.length === 0 ? (

          <div className="p-16 text-center text-slate-500">

            <ShoppingCart
              size={40}
              className="mx-auto mb-3 text-slate-300"
            />

            No hay pedidos para mostrar.

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-slate-50 text-xs uppercase text-slate-500">

                <tr>
                  <th className="px-5 py-4">Pedido</th>
                  <th className="px-5 py-4">Cliente</th>
                  <th className="px-5 py-4">Fecha</th>
                  <th className="px-5 py-4">Total</th>
                  <th className="px-5 py-4">Estado</th>
                  <th className="px-5 py-4 text-right">
                    Acciones
                  </th>
                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {orders.map(order => (

                  <tr
                    key={order.id}
                    className="hover:bg-slate-50"
                  >

                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-blue-600">
                      PED-{String(order.id).padStart(5, '0')}
                    </td>

                    <td className="px-5 py-4 font-medium text-slate-800">
                      {customerName(order.customer_id)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                      {formatDate(order.created_at)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-900">
                      {money(order.total)}
                    </td>

                    <td className="px-5 py-4">

                      <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[order.status]}`}>
                        {statusLabels[order.status]}
                      </span>

                    </td>

                    <td className="px-5 py-4">

                      <div className="flex justify-end gap-2">

                        <button
                          title="Ver detalle"
                          aria-label="Ver detalle"
                          disabled={saving}
                          onClick={() =>
                            void openDetail(order.id)
                          }
                          className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Eye size={18} />
                        </button>

                        {order.status === 'pending' && (

                          <button
                            title="Confirmar pedido"
                            aria-label="Confirmar pedido"
                            disabled={saving}
                            onClick={() => {
                              setFormError('')
                              setAction({
                                order,
                                type: 'confirm',
                              })
                            }}
                            className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                          >
                            <CheckCircle2 size={18} />
                          </button>

                        )}

                        {isAdmin &&
                          order.status !== 'cancelled' && (

                          <button
                            title="Cancelar pedido"
                            aria-label="Cancelar pedido"
                            disabled={saving}
                            onClick={() => {
                              setFormError('')
                              setAction({
                                order,
                                type: 'cancel',
                              })
                            }}
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          >
                            <XCircle size={18} />
                          </button>

                        )}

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
            {total} pedidos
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


      {/* MODAL NUEVO PEDIDO */}

      {showCreate && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Nuevo pedido"
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >

            <div className="flex items-center justify-between border-b border-slate-200 p-6">

              <div>

                <h2 className="text-xl font-bold text-slate-900">
                  Nuevo pedido
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Seleccioná el cliente y los productos.
                </p>

              </div>

              <button
                aria-label="Cerrar"
                disabled={saving}
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-6 p-6">

              {formError && (
                <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {formError}
                </div>
              )}

              <div>

                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Cliente
                </label>

                <select
                  className={inputClass}
                  value={customerId}
                  disabled={saving}
                  onChange={event =>
                    setCustomerId(Number(event.target.value))
                  }
                >

                  <option value={0}>
                    Seleccionar cliente
                  </option>

                  {customers
                    .filter(customer => customer.is_active)
                    .map(customer => (

                      <option
                        key={customer.id}
                        value={customer.id}
                      >
                        {customer.name}
                      </option>

                    ))}

                </select>

              </div>


              {/* AGREGAR PRODUCTO */}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">

                <div className="mb-4 flex items-center gap-2 font-semibold text-slate-800">
                  <Package size={18} />
                  Agregar productos
                </div>

                <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_110px_auto]">

                  <div>

                    <label className="mb-2 block text-sm text-slate-600">
                      Producto
                    </label>

                    <select
                      className={`${inputClass} bg-white`}
                      value={productId}
                      disabled={saving}
                      onChange={event =>
                        setProductId(Number(event.target.value))
                      }
                    >

                      <option value={0}>
                        Seleccionar producto
                      </option>

                      {products
                        .filter(product => product.is_active)
                        .map(product => (

                          <option
                            key={product.id}
                            value={product.id}
                          >
                            {product.name}
                            {' — '}
                            {money(product.price)}
                            {' — Stock: '}
                            {product.stock}
                          </option>

                        ))}

                    </select>

                  </div>

                  <div>

                    <label className="mb-2 block text-sm text-slate-600">
                      Cantidad
                    </label>

                    <input
                      type="number"
                      min={1}
                      max={100000}
                      step={1}
                      value={quantity}
                      disabled={saving}
                      onChange={event =>
                        setQuantity(Number(event.target.value))
                      }
                      className={`${inputClass} bg-white`}
                    />

                  </div>

                  <button
                    onClick={addItem}
                    disabled={saving}
                    className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
                  >
                    <Plus size={18} />
                    Agregar
                  </button>

                </div>

              </div>


              {/* ITEMS DEL PEDIDO */}

              <div className="overflow-x-auto rounded-lg border border-slate-200">

                <table className="w-full text-sm">

                  <thead className="bg-slate-50 text-left text-slate-600">

                    <tr>
                      <th className="p-3">Producto</th>
                      <th className="p-3">Cantidad</th>
                      <th className="p-3">Precio</th>
                      <th className="p-3">Subtotal</th>
                      <th className="p-3"></th>
                    </tr>

                  </thead>

                  <tbody className="divide-y divide-slate-100">

                    {items.length === 0 && (

                      <tr>
                        <td
                          colSpan={5}
                          className="p-8 text-center text-slate-400"
                        >
                          Todavía no agregaste productos.
                        </td>
                      </tr>

                    )}

                    {items.map(item => (

                      <tr key={item.product_id}>

                        <td className="p-3 font-medium text-slate-800">
                          {productName(item.product_id)}
                        </td>

                        <td className="p-3">
                          {item.quantity}
                        </td>

                        <td className="whitespace-nowrap p-3">
                          {money(productPrice(item.product_id))}
                        </td>

                        <td className="whitespace-nowrap p-3 font-semibold">
                          {money(
                            productPrice(item.product_id) *
                            item.quantity
                          )}
                        </td>

                        <td className="p-3">

                          <button
                            aria-label="Quitar producto"
                            disabled={saving}
                            onClick={() =>
                              removeItem(item.product_id)
                            }
                            className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                          >
                            <Trash2 size={17} />
                          </button>

                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>


              {/* TOTAL */}

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-900 p-5 text-white">

                <div>

                  <p className="text-sm text-slate-400">
                    Total estimado
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    El importe definitivo lo calcula el servidor.
                  </p>

                </div>

                <p className="text-3xl font-bold">
                  {money(estimatedTotal)}
                </p>

              </div>

              <p className="text-xs text-slate-500">
                El pedido se creará como pendiente.
                El stock se descontará únicamente al confirmarlo.
              </p>

            </div>

            <div className="flex justify-end gap-3 border-t border-slate-200 p-6">

              <button
                disabled={saving}
                onClick={() => setShowCreate(false)}
                className={`${buttonClass} border border-slate-200 text-slate-600`}
              >
                Cancelar
              </button>

              <button
                disabled={saving || items.length === 0 || !customerId}
                onClick={() => void saveOrder()}
                className={`${buttonClass} bg-blue-600 text-white hover:bg-blue-700`}
              >

                {saving && (
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />
                )}

                Guardar pedido

              </button>

            </div>

          </div>

        </div>

      )}


      {/* MODAL DETALLE */}

      {selectedOrder && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Detalle del pedido"
            className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >

            <div className="flex items-center justify-between border-b border-slate-200 p-6">

              <div>

                <h2 className="text-xl font-bold text-slate-900">
                  PED-{String(selectedOrder.id).padStart(5, '0')}
                </h2>

                <p className="text-sm text-slate-500">
                  Detalle del pedido
                </p>

              </div>

              <button
                aria-label="Cerrar detalle"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={22} />
              </button>

            </div>

            <div className="space-y-6 p-6">

              <div className="grid grid-cols-2 gap-5 rounded-xl bg-slate-50 p-4 text-sm">

                <div>

                  <p className="text-slate-500">Cliente</p>

                  <p className="font-semibold">
                    {customerName(selectedOrder.customer_id)}
                  </p>

                </div>

                <div>

                  <p className="mb-1 text-slate-500">Estado</p>

                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusStyles[selectedOrder.status]}`}>
                    {statusLabels[selectedOrder.status]}
                  </span>

                </div>

                <div>

                  <p className="text-slate-500">Creado</p>

                  <p className="font-medium">
                    {formatDate(selectedOrder.created_at)}
                  </p>

                </div>

                <div>

                  <p className="text-slate-500">Usuario</p>

                  <p className="font-medium">
                    #{selectedOrder.user_id}
                  </p>

                </div>

                <div>

                  <p className="text-slate-500">Confirmado</p>

                  <p>
                    {formatDate(selectedOrder.confirmed_at)}
                  </p>

                </div>

                <div>

                  <p className="text-slate-500">Cancelado</p>

                  <p>
                    {formatDate(selectedOrder.cancelled_at)}
                  </p>

                </div>

              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">

                <table className="w-full text-left text-sm">

                  <thead className="bg-slate-50 text-slate-600">

                    <tr>
                      <th className="p-3">Producto</th>
                      <th className="p-3">Cantidad</th>
                      <th className="p-3">Precio unitario</th>
                      <th className="p-3">Subtotal</th>
                    </tr>

                  </thead>

                  <tbody className="divide-y divide-slate-100">

                    {selectedOrder.items.map(item => (

                      <tr key={item.id}>

                        <td className="p-3 font-medium">
                          {productName(item.product_id)}
                        </td>

                        <td className="p-3">
                          {item.quantity}
                        </td>

                        <td className="whitespace-nowrap p-3">
                          {money(item.unit_price)}
                        </td>

                        <td className="whitespace-nowrap p-3 font-semibold">
                          {money(item.subtotal)}
                        </td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-900 p-5 text-white">

                <span>Total del pedido</span>

                <span className="text-2xl font-bold">
                  {money(selectedOrder.total)}
                </span>

              </div>

            </div>

            <div className="flex justify-end border-t border-slate-200 p-6">

              <button
                onClick={() => setSelectedOrder(null)}
                className={`${buttonClass} bg-slate-100 text-slate-700`}
              >
                Cerrar
              </button>

            </div>

          </div>

        </div>

      )}


      {/* MODAL CONFIRMACIÓN DE OPERACIONES */}

      {action && (

        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar operación"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >

            <div className={`mb-4 inline-flex rounded-full p-3 ${
              action.type === 'confirm'
                ? 'bg-emerald-100 text-emerald-600'
                : 'bg-red-100 text-red-600'
            }`}>

              {action.type === 'confirm'
                ? <CheckCircle2 size={28} />
                : <XCircle size={28} />
              }

            </div>

            <h2 className="text-xl font-bold text-slate-900">

              {action.type === 'confirm'
                ? 'Confirmar pedido'
                : 'Cancelar pedido'
              }

            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-500">

              {action.type === 'confirm'
                ? 'Se descontarán del inventario las cantidades correspondientes a este pedido.'
                : action.order.status === 'confirmed'
                  ? 'Se cancelará el pedido y se devolverán los productos al inventario.'
                  : 'Se cancelará el pedido pendiente sin modificar el inventario.'
              }

            </p>

            <p className="mt-3 font-semibold text-slate-800">
              Pedido #{action.order.id}
              {' — '}
              {money(action.order.total)}
            </p>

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
                className={`${buttonClass} text-white ${
                  action.type === 'confirm'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >

                {saving && (
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />
                )}

                {action.type === 'confirm'
                  ? 'Confirmar'
                  : 'Cancelar pedido'
                }

              </button>

            </div>

          </div>

        </div>

      )}

    </div>

  )
}