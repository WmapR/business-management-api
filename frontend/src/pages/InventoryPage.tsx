import { useEffect, useState } from 'react'

import {
  Warehouse,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Package,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  X,
  History,
} from 'lucide-react'

import axios from 'axios'

import {
  getMovements,
  stockEntry,
  stockExit,
} from '../services/inventoryService'

import { getProducts } from '../services/productService'

import type { Product } from '../types/product'

import type {
  StockMovement,
  MovementType,
} from '../types/inventory'


interface Props {
  token: string
}


const PAGE_SIZE = 15

const MAX_STOCK = 2147483647


const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'


const buttonClass =
  'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-50'


function formatNumber(value: number) {

  return new Intl.NumberFormat('es-AR').format(value)
}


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

      const translations: Record<string, string> = {
        'Insufficient stock':
          'Stock insuficiente para realizar la salida.',

        'Stock limit exceeded':
          'Se superó el límite máximo de stock.',

        'Active product not found':
          'El producto no existe o está desactivado.',

        'Product not found':
          'Producto no encontrado.',

        'Invalid movement reason':
          'El motivo del movimiento no es válido.',

        'Invalid movement type':
          'Tipo de movimiento incorrecto.',
      }

      return translations[detail] || detail
    }
  }

  return 'No se pudo completar la operación.'
}


export default function InventoryPage({
  token,
}: Props) {

  const [products, setProducts] =
    useState<Product[]>([])

  const [movements, setMovements] =
    useState<StockMovement[]>([])

  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)

  const [productFilter, setProductFilter] =
    useState(0)

  const [movementFilter, setMovementFilter] =
    useState<MovementType | ''>('')

  const [refresh, setRefresh] = useState(0)

  const [loading, setLoading] = useState(true)

  const [catalogLoading, setCatalogLoading] =
    useState(true)

  const [catalogError, setCatalogError] =
    useState('')

  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [saving, setSaving] = useState(false)

  const [adjustmentType, setAdjustmentType] =
    useState<MovementType | null>(null)

  const [productId, setProductId] = useState(0)

  const [quantity, setQuantity] = useState(1)

  const [reason, setReason] = useState('')

  const [formError, setFormError] = useState('')


  // ==========================================
  // CARGAR PRODUCTOS
  // ==========================================

  useEffect(() => {

    let active = true

    async function loadProducts() {

      setCatalogLoading(true)
      setCatalogError('')

      try {

        const allProducts: Product[] = []

        let currentOffset = 0

        while (true) {

          const result = await getProducts(token, {
            offset: currentOffset,
            limit: 100,
            active_only: false,
          })

          if (!active) return

          allProducts.push(...result.items)

          currentOffset += result.items.length

          if (
            result.items.length === 0 ||
            currentOffset >= result.total
          ) break
        }

        if (active)
          setProducts(allProducts)

      } catch (err) {

        if (active)
          setCatalogError(errorMessage(err))

      } finally {

        if (active)
          setCatalogLoading(false)
      }
    }

    void loadProducts()

    return () => {
      active = false
    }

  }, [token, refresh])


  // ==========================================
  // CARGAR MOVIMIENTOS
  // ==========================================

  useEffect(() => {

    let active = true

    async function loadMovements() {

      setLoading(true)
      setError('')

      try {

        const result = await getMovements(token, {
          offset,
          limit: PAGE_SIZE,

          product_id:
            productFilter || undefined,

          movement_type:
            movementFilter || undefined,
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

        setMovements(result.items)
        setTotal(result.total)

      } catch (err) {

        if (active)
          setError(errorMessage(err))

      } finally {

        if (active)
          setLoading(false)
      }
    }

    void loadMovements()

    return () => {
      active = false
    }

  }, [
    token,
    offset,
    productFilter,
    movementFilter,
    refresh,
  ])


  // ==========================================
  // MENSAJE TEMPORAL
  // ==========================================

  useEffect(() => {

    if (!success) return

    const timer = window.setTimeout(
      () => setSuccess(''),
      4000,
    )

    return () => window.clearTimeout(timer)

  }, [success])


  // ==========================================
  // INDICADORES
  // ==========================================

  const activeProducts = products.filter(
    product => product.is_active
  )

  const totalStock = activeProducts.reduce(
    (sum, product) => sum + product.stock,
    0,
  )

  const lowStock = activeProducts.filter(
    product => product.stock <= 5
  ).length

  const selectedProduct = products.find(
    product => product.id === productId
  )

  const projectedStock = selectedProduct
    ? selectedProduct.stock +
      (adjustmentType === 'in'
        ? quantity
        : -quantity)
    : 0


  function productName(id: number) {

    return products.find(
      product => product.id === id
    )?.name || `Producto #${id}`
  }


  // ==========================================
  // ABRIR AJUSTE
  // ==========================================

  function openAdjustment(type: MovementType) {

    setAdjustmentType(type)
    setProductId(0)
    setQuantity(1)
    setReason('')
    setFormError('')
  }


  // ==========================================
  // GUARDAR MOVIMIENTO
  // ==========================================

  async function saveAdjustment() {

    setFormError('')

    if (!adjustmentType) return

    if (!selectedProduct?.is_active) {

      setFormError(
        'Seleccioná un producto activo.'
      )

      return
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 1000000
    ) {

      setFormError(
        'La cantidad debe estar entre 1 y 1.000.000.'
      )

      return
    }

    if (
      reason.trim().length < 3 ||
      reason.trim().length > 255
    ) {

      setFormError(
        'El motivo debe contener entre 3 y 255 caracteres.'
      )

      return
    }

    if (projectedStock < 0) {

      setFormError('Stock insuficiente.')
      return
    }

    if (projectedStock > MAX_STOCK) {

      setFormError(
        'Se superó el límite máximo de stock.'
      )

      return
    }

    setSaving(true)

    try {

      const data = {
        product_id: productId,
        quantity,
        reason: reason.trim(),
      }

      const result =
        adjustmentType === 'in'
          ? await stockEntry(token, data)
          : await stockExit(token, data)

      setSuccess(
        `Movimiento registrado. Stock actual: ${
          formatNumber(result.new_stock)
        } unidades.`
      )

      setAdjustmentType(null)

      setOffset(0)
      setProductFilter(0)
      setMovementFilter('')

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
            Inventario
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Control de existencias y movimientos de stock.
          </p>

        </div>

        <div className="flex flex-wrap gap-2">

          <button
            className={`${buttonClass} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50`}
            disabled={loading || catalogLoading || saving}
            onClick={() =>
              setRefresh(previous => previous + 1)
            }
          >
            <RefreshCw size={17} />
            Actualizar
          </button>

          <button
            className={`${buttonClass} bg-emerald-600 text-white hover:bg-emerald-700`}
            disabled={catalogLoading || !!catalogError || saving}
            onClick={() => openAdjustment('in')}
          >
            <ArrowDownLeft size={19} />
            Entrada
          </button>

          <button
            className={`${buttonClass} bg-red-600 text-white hover:bg-red-700`}
            disabled={catalogLoading || !!catalogError || saving}
            onClick={() => openAdjustment('out')}
          >
            <ArrowUpRight size={19} />
            Salida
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


      {/* INDICADORES */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <div>

              <p className="text-sm text-slate-500">
                Productos activos
              </p>

              <p className="mt-2 text-3xl font-bold text-slate-900">
                {catalogLoading || catalogError
                  ? '—'
                  : formatNumber(activeProducts.length)}
              </p>

            </div>

            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Package size={25} />
            </div>

          </div>

        </div>


        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <div>

              <p className="text-sm text-slate-500">
                Unidades en stock
              </p>

              <p className="mt-2 text-3xl font-bold text-slate-900">
                {catalogLoading || catalogError
                  ? '—'
                  : formatNumber(totalStock)}
              </p>

            </div>

            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
              <Warehouse size={25} />
            </div>

          </div>

        </div>


        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <div>

              <p className="text-sm text-slate-500">
                Stock bajo (≤ 5)
              </p>

              <p className="mt-2 text-3xl font-bold text-amber-600">
                {catalogLoading || catalogError
                  ? '—'
                  : formatNumber(lowStock)}
              </p>

            </div>

            <div className="rounded-xl bg-amber-50 p-3 text-amber-600">
              <AlertCircle size={25} />
            </div>

          </div>

        </div>


        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <div>

              <p className="text-sm text-slate-500">
                Movimientos encontrados
              </p>

              <p className="mt-2 text-3xl font-bold text-slate-900">
                {loading || error
                  ? '—'
                  : formatNumber(total)}
              </p>

            </div>

            <div className="rounded-xl bg-violet-50 p-3 text-violet-600">
              <History size={25} />
            </div>

          </div>

        </div>

      </div>


      {/* HISTORIAL */}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 p-5">

          <h2 className="font-semibold text-slate-800">
            Historial de movimientos
          </h2>

          <div className="flex flex-wrap gap-2">

            <select
              aria-label="Filtrar por producto"
              value={productFilter}
              onChange={event => {

                setProductFilter(
                  Number(event.target.value)
                )

                setOffset(0)
              }}
              className="max-w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >

              <option value={0}>
                Todos los productos
              </option>

              {products.map(product => (

                <option
                  key={product.id}
                  value={product.id}
                >
                  {product.name}
                  {!product.is_active
                    ? ' (Inactivo)'
                    : ''}
                </option>

              ))}

            </select>


            <select
              aria-label="Filtrar tipo de movimiento"
              value={movementFilter}
              onChange={event => {

                setMovementFilter(
                  event.target.value as MovementType | ''
                )

                setOffset(0)
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >

              <option value="">
                Todos los movimientos
              </option>

              <option value="in">
                Entradas
              </option>

              <option value="out">
                Salidas
              </option>

            </select>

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
            No se pudo cargar el historial.
          </div>

        ) : movements.length === 0 ? (

          <div className="p-16 text-center text-slate-500">

            <History
              size={40}
              className="mx-auto mb-3 text-slate-300"
            />

            No hay movimientos para mostrar.

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-slate-50 text-xs uppercase text-slate-500">

                <tr>

                  <th className="px-4 py-4">ID</th>

                  <th className="px-4 py-4">Fecha</th>

                  <th className="px-4 py-4">Producto</th>

                  <th className="px-4 py-4">Tipo</th>

                  <th className="px-4 py-4 text-right">
                    Cantidad
                  </th>

                  <th className="px-4 py-4 text-right">
                    Anterior
                  </th>

                  <th className="px-4 py-4 text-right">
                    Actual
                  </th>

                  <th className="px-4 py-4">Motivo</th>

                  <th className="px-4 py-4">Pedido</th>

                  <th className="px-4 py-4">Usuario</th>

                </tr>

              </thead>


              <tbody className="divide-y divide-slate-100">

                {movements.map(movement => (

                  <tr
                    key={movement.id}
                    className="hover:bg-slate-50"
                  >

                    <td className="px-4 py-4 font-medium text-slate-500">
                      #{movement.id}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-slate-500">
                      {formatDate(movement.created_at)}
                    </td>

                    <td className="px-4 py-4 font-semibold text-slate-800">
                      {productName(movement.product_id)}
                    </td>

                    <td className="px-4 py-4">

                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                        movement.movement_type === 'in'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-red-100 text-red-700'
                      }`}>

                        {movement.movement_type === 'in'
                          ? <ArrowDownLeft size={14} />
                          : <ArrowUpRight size={14} />
                        }

                        {movement.movement_type === 'in'
                          ? 'Entrada'
                          : 'Salida'}

                      </span>

                    </td>

                    <td className={`px-4 py-4 text-right font-bold ${
                      movement.movement_type === 'in'
                        ? 'text-emerald-600'
                        : 'text-red-600'
                    }`}>

                      {movement.movement_type === 'in'
                        ? '+'
                        : '-'}

                      {formatNumber(movement.quantity)}

                    </td>

                    <td className="px-4 py-4 text-right text-slate-500">
                      {formatNumber(movement.previous_stock)}
                    </td>

                    <td className="px-4 py-4 text-right font-semibold text-slate-900">
                      {formatNumber(movement.new_stock)}
                    </td>

                    <td className="max-w-64 break-words px-4 py-4 text-slate-600">
                      {movement.reason}
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-blue-600">

                      {movement.order_id !== null
                        ? `PED-${String(movement.order_id).padStart(5, '0')}`
                        : '—'}

                    </td>

                    <td className="px-4 py-4 text-slate-500">
                      #{movement.user_id}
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

            {formatNumber(total)} movimientos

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


      {/* MODAL DE AJUSTE */}

      {adjustmentType && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Movimiento de inventario"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >

            <div className="flex items-center justify-between border-b border-slate-200 p-6">

              <div className="flex items-center gap-3">

                <div className={`rounded-xl p-3 ${
                  adjustmentType === 'in'
                    ? 'bg-emerald-100 text-emerald-600'
                    : 'bg-red-100 text-red-600'
                }`}>

                  {adjustmentType === 'in'
                    ? <ArrowDownLeft size={25} />
                    : <ArrowUpRight size={25} />}

                </div>

                <div>

                  <h2 className="text-xl font-bold text-slate-900">

                    {adjustmentType === 'in'
                      ? 'Entrada de stock'
                      : 'Salida de stock'}

                  </h2>

                  <p className="text-sm text-slate-500">
                    Registrar movimiento manual.
                  </p>

                </div>

              </div>

              <button
                aria-label="Cerrar"
                disabled={saving}
                onClick={() => setAdjustmentType(null)}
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

                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Producto
                </label>

                <select
                  value={productId}
                  disabled={saving}
                  onChange={event =>
                    setProductId(Number(event.target.value))
                  }
                  className={inputClass}
                >

                  <option value={0}>
                    Seleccionar producto
                  </option>

                  {activeProducts.map(product => (

                    <option
                      key={product.id}
                      value={product.id}
                    >

                      {product.name}

                      {' — Stock: '}

                      {formatNumber(product.stock)}

                    </option>

                  ))}

                </select>

              </div>


              <div>

                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Cantidad
                </label>

                <input
                  type="number"
                  min={1}
                  max={1000000}
                  step={1}
                  value={quantity}
                  disabled={saving}
                  onChange={event =>
                    setQuantity(Number(event.target.value))
                  }
                  className={inputClass}
                />

              </div>


              {/* PREVISUALIZACIÓN DEL STOCK */}

              {selectedProduct && (

                <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">

                  <div>

                    <p className="text-xs text-slate-500">
                      Stock actual
                    </p>

                    <p className="mt-2 text-xl font-bold text-slate-800">
                      {formatNumber(selectedProduct.stock)}
                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-slate-500">
                      Movimiento
                    </p>

                    <p className={`mt-2 text-xl font-bold ${
                      adjustmentType === 'in'
                        ? 'text-emerald-600'
                        : 'text-red-600'
                    }`}>

                      {adjustmentType === 'in'
                        ? '+'
                        : '-'}

                      {formatNumber(quantity)}

                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-slate-500">
                      Stock estimado
                    </p>

                    <p className={`mt-2 text-xl font-bold ${
                      projectedStock < 0 ||
                      projectedStock > MAX_STOCK
                        ? 'text-red-600'
                        : 'text-blue-600'
                    }`}>

                      {formatNumber(projectedStock)}

                    </p>

                  </div>

                </div>

              )}


              <div>

                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Motivo del movimiento
                </label>

                <textarea
                  rows={4}
                  maxLength={255}
                  value={reason}
                  disabled={saving}
                  onChange={event =>
                    setReason(event.target.value)
                  }
                  placeholder={
                    adjustmentType === 'in'
                      ? 'Ej.: Compra a proveedor, reposición...'
                      : 'Ej.: Consumo interno, rotura, ajuste...'
                  }
                  className={inputClass}
                />

                <p className="mt-1 text-right text-xs text-slate-400">
                  {reason.length}/255
                </p>

              </div>


              <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs leading-relaxed text-blue-700">

                El movimiento quedará registrado en el
                historial junto con el usuario responsable,
                la fecha y las existencias anteriores y posteriores.

              </div>

            </div>


            <div className="flex justify-end gap-3 border-t border-slate-200 p-6">

              <button
                disabled={saving}
                onClick={() => setAdjustmentType(null)}
                className={`${buttonClass} border border-slate-200 text-slate-600`}
              >
                Cancelar
              </button>

              <button
                disabled={
                  saving ||
                  !productId ||
                  !Number.isInteger(quantity) ||
                  quantity < 1 ||
                  quantity > 1000000 ||
                  reason.trim().length < 3 ||
                  projectedStock < 0 ||
                  projectedStock > MAX_STOCK
                }
                onClick={() => void saveAdjustment()}
                className={`${buttonClass} text-white ${
                  adjustmentType === 'in'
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

                Registrar movimiento

              </button>

            </div>

          </div>

        </div>

      )}

    </div>

  )
}