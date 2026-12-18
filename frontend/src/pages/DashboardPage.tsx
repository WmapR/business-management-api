
import { useEffect, useState } from 'react'

import {
  Users,
  Package,
  ShoppingCart,
  DollarSign,
  Warehouse,
  AlertTriangle,
  RefreshCw,
  LoaderCircle,
  TrendingUp,
} from 'lucide-react'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

import { getDashboard } from '../services/dashboardService'

import type {
  DashboardSummary,
  LowStockProduct,
  TopProduct,
} from '../types/dashboard'

interface DashboardPageProps {
  token: string
}

function formatMoney(value: string | number) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2,
  }).format(Number(value))
}

function formatNumber(value: number) {
  return new Intl.NumberFormat('es-AR').format(value)
}

export default function DashboardPage({
  token,
}: DashboardPageProps) {

  const [summary, setSummary] =
    useState<DashboardSummary | null>(null)

  const [lowStock, setLowStock] =
    useState<LowStockProduct[]>([])

  const [topProducts, setTopProducts] =
    useState<TopProduct[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {

    let active = true

    async function loadDashboard() {

      setLoading(true)
      setError('')

      try {

        const data = await getDashboard(token)

        if (!active) return

        setSummary(data.summary)
        setLowStock(data.lowStock)
        setTopProducts(data.topProducts)

      } catch {

        if (active) {
          setError('No se pudo cargar la información del dashboard. Verificá la conexión y tu sesión.')
        }

      } finally {

        if (active) {
          setLoading(false)
        }

      }
    }

    void loadDashboard()

    return () => {
      active = false
    }

  }, [token, refresh])

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-3 text-slate-500">
        <LoaderCircle className="animate-spin text-blue-600" size={25} />
        Cargando información...
      </div>
    )
  }

  if (error || !summary) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-8 text-center">

        <AlertTriangle size={36} className="mx-auto text-red-500 mb-4" />

        <p className="text-red-600">
          {error || 'Información no disponible.'}
        </p>

        <button
          onClick={() => setRefresh(value => value + 1)}
          className="mt-5 bg-blue-600 text-white px-5 py-2.5 rounded-lg"
        >
          Reintentar
        </button>

      </div>
    )
  }

  const totalOrders =
    summary.confirmed_orders +
    summary.pending_orders +
    summary.cancelled_orders

  const cards = [
    {
      label: 'Clientes activos',
      value: formatNumber(summary.active_customers),
      icon: Users,
      color: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Productos activos',
      value: formatNumber(summary.active_products),
      icon: Package,
      color: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Pedidos totales',
      value: formatNumber(totalOrders),
      icon: ShoppingCart,
      color: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Ventas confirmadas',
      value: formatMoney(summary.total_sales),
      icon: DollarSign,
      color: 'bg-emerald-50 text-emerald-600',
    },
  ]

  const orderData = [
    {
      name: 'Confirmados',
      cantidad: summary.confirmed_orders,
    },
    {
      name: 'Pendientes',
      cantidad: summary.pending_orders,
    },
    {
      name: 'Cancelados',
      cantidad: summary.cancelled_orders,
    },
  ]

  return (
    <div className="space-y-7">

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Dashboard
          </h1>

          <p className="text-sm text-slate-500 mt-1">
            Resumen general de tu negocio
          </p>
        </div>

        <button
          onClick={() => setRefresh(value => value + 1)}
          className="flex items-center gap-2 bg-white border border-slate-200 px-4 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          <RefreshCw size={16} />
          Actualizar
        </button>

      </div>

      {/* Indicadores principales */}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">

        {cards.map(({ label, value, icon: Icon, color }) => (

          <div
            key={label}
            className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm"
          >

            <div className="flex items-center justify-between gap-2">

              <p className="text-sm font-medium text-slate-500">
                {label}
              </p>

              <div className={`p-3 rounded-xl ${color}`}>
                <Icon size={21} />
              </div>

            </div>

            <h2 className="text-2xl font-bold text-slate-900 mt-5 break-words">
              {value}
            </h2>

            <p className="text-xs text-slate-400 mt-2">
              Datos del sistema
            </p>

          </div>

        ))}

      </div>

      {/* Gráfico e inventario */}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        <section className="xl:col-span-2 min-w-0 bg-white border border-slate-200 rounded-xl p-6 shadow-sm">

          <h2 className="font-bold text-slate-800">
            Estado de pedidos
          </h2>

          <p className="text-xs text-slate-400 mt-1">
            Distribución según estado actual
          </p>

          <div className="h-64 mt-6">

            <ResponsiveContainer width="100%" height="100%">

              <BarChart data={orderData}>

                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                />

                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />

                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />

                <Tooltip />

                <Bar
                  dataKey="cantidad"
                  name="Pedidos"
                  fill="#2563eb"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={65}
                />

              </BarChart>

            </ResponsiveContainer>

          </div>

        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">

          <div className="flex items-center gap-3">

            <div className="bg-blue-50 text-blue-600 p-3 rounded-xl">
              <Warehouse size={23} />
            </div>

            <h2 className="font-bold text-slate-800">
              Inventario
            </h2>

          </div>

          <div className="mt-8">

            <p className="text-sm text-slate-500">
              Unidades disponibles
            </p>

            <p className="text-4xl font-bold text-slate-900 mt-2">
              {formatNumber(summary.total_stock)}
            </p>

          </div>

          <div className="border-t border-slate-100 mt-6 pt-6">

            <p className="text-sm text-slate-500">
              Valor del inventario a precio de venta
            </p>

            <p className="text-2xl font-bold text-blue-600 mt-2">
              {formatMoney(summary.inventory_value)}
            </p>

          </div>

          <div className="mt-6 bg-amber-50 rounded-lg p-3 flex items-center gap-3 text-amber-700 text-sm">
            <AlertTriangle size={19} />
            {lowStock.length} productos listados con stock bajo
          </div>

        </section>

      </div>

      {/* Tabla de stock bajo */}

      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">

        <div className="p-6 flex items-center gap-3">

          <AlertTriangle className="text-amber-500" size={22} />

          <div>
            <h2 className="font-bold text-slate-800">
              Productos con stock bajo
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Productos con cinco unidades o menos
            </p>
          </div>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-sm">

            <thead className="bg-slate-50 text-slate-500">

              <tr>
                <th className="text-left px-6 py-3 font-medium">Producto</th>
                <th className="text-right px-6 py-3 font-medium">Precio</th>
                <th className="text-center px-6 py-3 font-medium">Stock</th>
                <th className="text-center px-6 py-3 font-medium">Estado</th>
              </tr>

            </thead>

            <tbody>

              {lowStock.length === 0 ? (

                <tr>
                  <td colSpan={4} className="text-center text-slate-400 py-10">
                    No hay productos con stock bajo.
                  </td>
                </tr>

              ) : (

                lowStock.map(product => (

                  <tr
                    key={product.id}
                    className="border-t border-slate-100 hover:bg-slate-50"
                  >

                    <td className="px-6 py-4 font-medium text-slate-700">
                      {product.name}
                    </td>

                    <td className="px-6 py-4 text-right">
                      {formatMoney(product.price)}
                    </td>

                    <td className="px-6 py-4 text-center">
                      {product.stock}
                    </td>

                    <td className="px-6 py-4 text-center">

                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                        product.stock === 0
                          ? 'bg-red-50 text-red-600'
                          : 'bg-amber-50 text-amber-700'
                      }`}>
                        {product.stock === 0
                          ? 'Sin stock'
                          : 'Stock bajo'}
                      </span>

                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

      </section>

      {/* Productos más vendidos */}

      <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">

        <div className="p-6 flex items-center gap-3">

          <TrendingUp size={23} className="text-emerald-600" />

          <div>
            <h2 className="font-bold text-slate-800">
              Productos más vendidos
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Según pedidos confirmados
            </p>
          </div>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-sm">

            <thead className="bg-slate-50 text-slate-500">

              <tr>
                <th className="text-left px-6 py-3 font-medium">Producto</th>
                <th className="text-center px-6 py-3 font-medium">Unidades vendidas</th>
                <th className="text-right px-6 py-3 font-medium">Importe</th>
              </tr>

            </thead>

            <tbody>

              {topProducts.length === 0 ? (

                <tr>
                  <td colSpan={3} className="text-center text-slate-400 py-10">
                    Todavía no hay ventas confirmadas.
                  </td>
                </tr>

              ) : (

                topProducts.map(product => (

                  <tr
                    key={product.product_id}
                    className="border-t border-slate-100 hover:bg-slate-50"
                  >

                    <td className="px-6 py-4 font-medium">
                      {product.name}
                    </td>

                    <td className="px-6 py-4 text-center">
                      {formatNumber(product.quantity_sold)}
                    </td>

                    <td className="px-6 py-4 text-right font-medium">
                      {formatMoney(product.revenue)}
                    </td>

                  </tr>

                ))

              )}

            </tbody>

          </table>

        </div>

      </section>

    </div>
  )
}
