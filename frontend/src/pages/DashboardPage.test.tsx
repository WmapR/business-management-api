
import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
} from 'vitest'

import {
  render,
  screen,
  within,
  waitFor,
  act,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import type { ReactNode } from 'react'

import DashboardPage from './DashboardPage'

import { getDashboard } from '../services/dashboardService'

import type {
  DashboardSummary,
  LowStockProduct,
  TopProduct,
} from '../types/dashboard'


// ==========================================
// MOCK DASHBOARD SERVICE
// ==========================================

vi.mock('../services/dashboardService', () => ({
  getDashboard: vi.fn(),
}))


// ==========================================
// MOCK RECHARTS
// ==========================================

vi.mock('recharts', () => ({

  ResponsiveContainer: ({
    children,
  }: {
    children: ReactNode
  }) => (
    <div data-testid="chart-container">
      {children}
    </div>
  ),

  BarChart: ({
    children,
    data,
  }: {
    children: ReactNode
    data: {
      name: string
      cantidad: number
    }[]
  }) => (
    <div data-testid="orders-chart">

      {data.map(item => (
        <div key={item.name}>
          {item.name}: {item.cantidad}
        </div>
      ))}

      {children}

    </div>
  ),

  Bar: () => null,

  XAxis: () => null,

  YAxis: () => null,

  CartesianGrid: () => null,

  Tooltip: () => null,

}))


// ==========================================
// TEST DATA
// ==========================================

const mockGetDashboard = vi.mocked(getDashboard)

const TOKEN = 'test-access-token'

const summary: DashboardSummary = {
  active_customers: 1250,
  active_products: 85,
  active_users: 3,
  total_sales: '1250000.50',
  confirmed_orders: 15,
  pending_orders: 7,
  cancelled_orders: 3,
  inventory_value: '6900000.00',
  total_stock: 12500,
}


const lowStock: LowStockProduct[] = [

  {
    id: 1,
    name: 'Industrial Bearing 6205',
    stock: 3,
    price: '35000.00',
  },

  {
    id: 2,
    name: 'Industrial Electric Motor',
    stock: 0,
    price: '450000.00',
  },

  {
    id: 3,
    name: 'Hydraulic Filter',
    stock: 5,
    price: '45000.00',
  },

]


const topProducts: TopProduct[] = [

  {
    product_id: 1,
    name: 'Industrial Bearing 6205',
    quantity_sold: 1200,
    revenue: '42000000.00',
  },

  {
    product_id: 4,
    name: 'Hydraulic Pump',
    quantity_sold: 15,
    revenue: '750000.00',
  },

]


const dashboardData = {
  summary,
  lowStock,
  topProducts,
}


type DashboardData = Awaited<
  ReturnType<typeof getDashboard>
>


// ==========================================
// TEST HELPERS
// ==========================================

function normalizeText(value: string) {

  return value
    .replace(/\s+/g, ' ')
    .trim()

}


function formatMoney(value: string | number) {

  const formatted = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2,
  }).format(Number(value))

  return normalizeText(formatted)

}


function formatNumber(value: number) {

  const formatted = new Intl.NumberFormat(
    'es-AR',
  ).format(value)

  return normalizeText(formatted)

}


function createDeferred<T>() {

  let resolve!: (value: T) => void

  let reject!: (reason?: unknown) => void

  const promise = new Promise<T>(
    (resolvePromise, rejectPromise) => {

      resolve = resolvePromise

      reject = rejectPromise

    },
  )

  return {
    promise,
    resolve,
    reject,
  }

}


function renderDashboard(
  token = TOKEN,
) {

  const interaction = userEvent.setup()

  return {
    ...render(
      <DashboardPage token={token} />,
    ),
    interaction,
  }

}


async function waitForDashboard() {

  return screen.findByRole('heading', {
    name: 'Dashboard',
  })

}


function getMetric(label: string) {

  const card = screen.getByText(
    label,
    { exact: true },
  ).parentElement?.parentElement

  if (!card) {

    throw new Error(
      `Metric card not found: ${label}`,
    )

  }

  return within(card).getByRole(
    'heading',
    { level: 2 },
  )

}


function getLowStockTable() {

  const heading = screen.getByRole(
    'heading',
    {
      name: 'Productos con stock bajo',
    },
  )

  const section = heading.closest('section')

  if (!section) {

    throw new Error(
      'Low stock section not found',
    )

  }

  return within(section).getByRole('table')

}


function getTopProductsTable() {

  const heading = screen.getByRole(
    'heading',
    {
      name: 'Productos más vendidos',
    },
  )

  const section = heading.closest('section')

  if (!section) {

    throw new Error(
      'Top products section not found',
    )

  }

  return within(section).getByRole('table')

}


// ==========================================
// DASHBOARD TESTS
// ==========================================

describe('DashboardPage', () => {

  beforeEach(() => {

    vi.resetAllMocks()

    mockGetDashboard.mockResolvedValue(
      dashboardData,
    )

  })


  // ========================================
  // LOADING AND INITIALIZATION
  // ========================================

  it('shows the initial loading state', async () => {

    const request =
      createDeferred<DashboardData>()

    mockGetDashboard.mockReturnValueOnce(
      request.promise,
    )

    renderDashboard()

    expect(
      screen.getByText(
        'Cargando información...',
      ),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('heading', {
        name: 'Dashboard',
      }),
    ).not.toBeInTheDocument()

    await act(async () => {

      request.resolve(dashboardData)

    })

    expect(
      await waitForDashboard(),
    ).toBeInTheDocument()

  })


  it('requests dashboard data with the session token', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      mockGetDashboard,
    ).toHaveBeenCalledTimes(1)

    expect(
      mockGetDashboard,
    ).toHaveBeenCalledWith(TOKEN)

  })


  it('renders the dashboard heading', async () => {

    renderDashboard()

    expect(
      await waitForDashboard(),
    ).toBeInTheDocument()

  })


  it('renders the dashboard description', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.getByText(
        'Resumen general de tu negocio',
      ),
    ).toBeInTheDocument()

  })


  it('removes the loading state after a successful request', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.queryByText(
        'Cargando información...',
      ),
    ).not.toBeInTheDocument()

  })


  // ========================================
  // BUSINESS METRICS
  // ========================================

  it('displays the active customer count', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      getMetric('Clientes activos'),
    ).toHaveTextContent(
      formatNumber(
        summary.active_customers,
      ),
    )

  })


  it('displays the active product count', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      getMetric('Productos activos'),
    ).toHaveTextContent(
      formatNumber(
        summary.active_products,
      ),
    )

  })


  it('calculates the total number of orders', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      getMetric('Pedidos totales'),
    ).toHaveTextContent(/^25$/)

  })


  it('displays confirmed sales', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      normalizeText(
        getMetric('Ventas confirmadas').textContent ?? '',
      ),
    ).toBe(
      formatMoney(summary.total_sales),
    )

  })


  it('renders all four business metric cards', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.getAllByText(
        'Datos del sistema',
      ),
    ).toHaveLength(4)

  })


  it('formats currency using Argentine conventions', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      normalizeText(
        getMetric('Ventas confirmadas').textContent ?? '',
      ),
    ).toBe(
      '$ 1.250.000,50',
    )

  })


  it('formats large numeric values', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      getMetric('Clientes activos'),
    ).toHaveTextContent(
      formatNumber(1250),
    )

    expect(
      screen.getByText(
        formatNumber(12500),
        { exact: true },
      ),
    ).toBeInTheDocument()

  })


  // ========================================
  // ORDERS CHART
  // ========================================

  it('renders the orders chart', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.getByTestId('orders-chart'),
    ).toBeInTheDocument()

  })


  it.each([
    ['Confirmados', 15],
    ['Pendientes', 7],
    ['Cancelados', 3],
  ] as const)(
    'passes %s order data to the chart',
    async (status, quantity) => {

      renderDashboard()

      await waitForDashboard()

      const chart = within(
        screen.getByTestId('orders-chart'),
      )

      expect(
        chart.getByText(
          `${status}: ${quantity}`,
        ),
      ).toBeInTheDocument()

    },
  )


  // ========================================
  // INVENTORY SUMMARY
  // ========================================

  it('displays the inventory section', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.getByRole('heading', {
        name: 'Inventario',
      }),
    ).toBeInTheDocument()

  })


  it('displays the total available stock', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.getByText(
        formatNumber(summary.total_stock),
        { exact: true },
      ),
    ).toBeInTheDocument()

  })


  it('displays the inventory value at sale price', async () => {

    renderDashboard()

    await waitForDashboard()

    const label = screen.getByText(
      'Valor del inventario a precio de venta',
    )

    const container = label.parentElement

    if (!container) {

      throw new Error(
        'Inventory value container not found',
      )

    }

    expect(
      within(container).getByText(
        formatMoney(summary.inventory_value),
      ),
    ).toBeInTheDocument()

  })


  it('displays the number of low stock products', async () => {

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.getByText(
        '3 productos listados con stock bajo',
      ),
    ).toBeInTheDocument()

  })


  // ========================================
  // LOW STOCK TABLE
  // ========================================

  it('renders the low stock table headings', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getLowStockTable(),
    )

    for (const name of [
      'Producto',
      'Precio',
      'Stock',
      'Estado',
    ]) {

      expect(
        table.getByRole('columnheader', {
          name,
        }),
      ).toBeInTheDocument()

    }

  })


  it('renders every low stock product', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getLowStockTable(),
    )

    for (const product of lowStock) {

      expect(
        table.getByText(product.name),
      ).toBeInTheDocument()

    }

    expect(
      table.getAllByRole('row'),
    ).toHaveLength(4)

  })


  it('displays low stock product prices', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getLowStockTable(),
    )

    for (const product of lowStock) {

      const row = table.getByRole('row', {
        name: new RegExp(product.name),
      })

      expect(
        within(row).getByText(
          formatMoney(product.price),
        ),
      ).toBeInTheDocument()

    }

  })


  it('marks products with zero units as out of stock', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getLowStockTable(),
    )

    const row = table.getByRole('row', {
      name: /Industrial Electric Motor/,
    })

    expect(
      within(row).getByText('Sin stock'),
    ).toHaveClass('text-red-600')

    expect(
      within(row).getByRole('cell', {
        name: '0',
      }),
    ).toBeInTheDocument()

  })


  it('marks products with available low stock', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getLowStockTable(),
    )

    const row = table.getByRole('row', {
      name: /Industrial Bearing 6205/,
    })

    expect(
      within(row).getByText('Stock bajo'),
    ).toHaveClass('text-amber-700')

    expect(
      within(row).getByRole('cell', {
        name: '3',
      }),
    ).toBeInTheDocument()

  })


  it('displays products at the five-unit threshold', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getLowStockTable(),
    )

    const row = table.getByRole('row', {
      name: /Hydraulic Filter/,
    })

    expect(
      within(row).getByRole('cell', {
        name: '5',
      }),
    ).toBeInTheDocument()

    expect(
      within(row).getByText('Stock bajo'),
    ).toBeInTheDocument()

  })


  it('shows an empty low stock message', async () => {

    mockGetDashboard.mockResolvedValueOnce({
      ...dashboardData,
      lowStock: [],
    })

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.getByText(
        'No hay productos con stock bajo.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        '0 productos listados con stock bajo',
      ),
    ).toBeInTheDocument()

  })


  // ========================================
  // TOP PRODUCTS TABLE
  // ========================================

  it('renders the top products table headings', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getTopProductsTable(),
    )

    for (const name of [
      'Producto',
      'Unidades vendidas',
      'Importe',
    ]) {

      expect(
        table.getByRole('columnheader', {
          name,
        }),
      ).toBeInTheDocument()

    }

  })


  it('renders all top selling products', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getTopProductsTable(),
    )

    for (const product of topProducts) {

      expect(
        table.getByText(product.name),
      ).toBeInTheDocument()

    }

    expect(
      table.getAllByRole('row'),
    ).toHaveLength(3)

  })


  it('displays formatted quantities sold', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getTopProductsTable(),
    )

    for (const product of topProducts) {

      const row = table.getByRole('row', {
        name: new RegExp(product.name),
      })

      expect(
        within(row).getByText(
          formatNumber(
            product.quantity_sold,
          ),
        ),
      ).toBeInTheDocument()

    }

  })


  it('displays formatted product revenue', async () => {

    renderDashboard()

    await waitForDashboard()

    const table = within(
      getTopProductsTable(),
    )

    for (const product of topProducts) {

      const row = table.getByRole('row', {
        name: new RegExp(product.name),
      })

      expect(
        within(row).getByText(
          formatMoney(product.revenue),
        ),
      ).toBeInTheDocument()

    }

  })


  it('shows an empty sales message', async () => {

    mockGetDashboard.mockResolvedValueOnce({
      ...dashboardData,
      topProducts: [],
    })

    renderDashboard()

    await waitForDashboard()

    expect(
      screen.getByText(
        'Todavía no hay ventas confirmadas.',
      ),
    ).toBeInTheDocument()

  })


  // ========================================
  // EMPTY BUSINESS DATA
  // ========================================

  it('renders an empty business dashboard', async () => {

    mockGetDashboard.mockResolvedValueOnce({

      summary: {
        active_customers: 0,
        active_products: 0,
        active_users: 1,
        total_sales: '0.00',
        confirmed_orders: 0,
        pending_orders: 0,
        cancelled_orders: 0,
        inventory_value: '0.00',
        total_stock: 0,
      },

      lowStock: [],

      topProducts: [],

    })

    renderDashboard()

    await waitForDashboard()

    expect(
      getMetric('Clientes activos'),
    ).toHaveTextContent(/^0$/)

    expect(
      getMetric('Productos activos'),
    ).toHaveTextContent(/^0$/)

    expect(
      getMetric('Pedidos totales'),
    ).toHaveTextContent(/^0$/)

    expect(
      normalizeText(
        getMetric('Ventas confirmadas').textContent ?? '',
      ),
    ).toBe(
      formatMoney(0),
    )

    expect(
      screen.getByText(
        'No hay productos con stock bajo.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Todavía no hay ventas confirmadas.',
      ),
    ).toBeInTheDocument()

  })


  // ========================================
  // ERROR HANDLING
  // ========================================

  it('displays an error when the service fails', async () => {

    mockGetDashboard.mockRejectedValueOnce(
      new Error('Network error'),
    )

    renderDashboard()

    expect(
      await screen.findByText(
        'No se pudo cargar la información del dashboard. Verificá la conexión y tu sesión.',
      ),
    ).toBeInTheDocument()

  })


  it('displays a retry button after an error', async () => {

    mockGetDashboard.mockRejectedValueOnce(
      new Error('Server error'),
    )

    renderDashboard()

    expect(
      await screen.findByRole('button', {
        name: 'Reintentar',
      }),
    ).toBeInTheDocument()

  })


  it('does not render business metrics after an error', async () => {

    mockGetDashboard.mockRejectedValueOnce(
      new Error('Request failed'),
    )

    renderDashboard()

    await screen.findByRole('button', {
      name: 'Reintentar',
    })

    expect(
      screen.queryByText(
        'Clientes activos',
      ),
    ).not.toBeInTheDocument()

    expect(
      screen.queryByRole('heading', {
        name: 'Dashboard',
      }),
    ).not.toBeInTheDocument()

  })


  it('recovers after a successful retry', async () => {

    mockGetDashboard
      .mockRejectedValueOnce(
        new Error('Connection failed'),
      )
      .mockResolvedValueOnce(
        dashboardData,
      )

    const {
      interaction,
    } = renderDashboard()

    await interaction.click(
      await screen.findByRole('button', {
        name: 'Reintentar',
      }),
    )

    expect(
      await waitForDashboard(),
    ).toBeInTheDocument()

    expect(
      mockGetDashboard,
    ).toHaveBeenCalledTimes(2)

    expect(
      screen.queryByRole('button', {
        name: 'Reintentar',
      }),
    ).not.toBeInTheDocument()

  })


  it('keeps the error screen when retry fails', async () => {

    mockGetDashboard.mockRejectedValue(
      new Error('Server unavailable'),
    )

    const {
      interaction,
    } = renderDashboard()

    await interaction.click(
      await screen.findByRole('button', {
        name: 'Reintentar',
      }),
    )

    await waitFor(() => {

      expect(
        mockGetDashboard,
      ).toHaveBeenCalledTimes(2)

    })

    expect(
      await screen.findByRole('button', {
        name: 'Reintentar',
      }),
    ).toBeInTheDocument()

  })


  // ========================================
  // REFRESH
  // ========================================

  it('refreshes dashboard information', async () => {

    const {
      interaction,
    } = renderDashboard()

    await waitForDashboard()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Actualizar',
      }),
    )

    await waitFor(() => {

      expect(
        mockGetDashboard,
      ).toHaveBeenCalledTimes(2)

    })

    expect(
      await waitForDashboard(),
    ).toBeInTheDocument()

  })


  it('displays updated values after refreshing', async () => {

    mockGetDashboard
      .mockResolvedValueOnce(
        dashboardData,
      )
      .mockResolvedValueOnce({

        ...dashboardData,

        summary: {
          ...summary,
          active_customers: 1500,
          active_products: 95,
          total_sales: '2000000.00',
        },

      })

    const {
      interaction,
    } = renderDashboard()

    await waitForDashboard()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Actualizar',
      }),
    )

    await waitFor(() => {

      expect(
        getMetric('Clientes activos'),
      ).toHaveTextContent(
        formatNumber(1500),
      )

    })

    expect(
      getMetric('Productos activos'),
    ).toHaveTextContent(/^95$/)

    expect(
      normalizeText(
        getMetric('Ventas confirmadas').textContent ?? '',
      ),
    ).toBe(
      formatMoney(2000000),
    )

  })


  it('shows loading while refreshing data', async () => {

    const request =
      createDeferred<DashboardData>()

    mockGetDashboard
      .mockResolvedValueOnce(
        dashboardData,
      )
      .mockReturnValueOnce(
        request.promise,
      )

    const {
      interaction,
    } = renderDashboard()

    await waitForDashboard()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Actualizar',
      }),
    )

    expect(
      screen.getByText(
        'Cargando información...',
      ),
    ).toBeInTheDocument()

    await act(async () => {

      request.resolve(dashboardData)

    })

    expect(
      await waitForDashboard(),
    ).toBeInTheDocument()

  })


  it('displays an error when refresh fails', async () => {

    mockGetDashboard
      .mockResolvedValueOnce(
        dashboardData,
      )
      .mockRejectedValueOnce(
        new Error('Refresh failed'),
      )

    const {
      interaction,
    } = renderDashboard()

    await waitForDashboard()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Actualizar',
      }),
    )

    expect(
      await screen.findByRole('button', {
        name: 'Reintentar',
      }),
    ).toBeInTheDocument()

  })


  // ========================================
  // SESSION TOKEN CHANGES
  // ========================================

  it('reloads dashboard data when the token changes', async () => {

    const {
      rerender,
    } = renderDashboard()

    await waitForDashboard()

    rerender(
      <DashboardPage token="new-token" />,
    )

    await waitFor(() => {

      expect(
        mockGetDashboard,
      ).toHaveBeenLastCalledWith(
        'new-token',
      )

    })

    expect(
      mockGetDashboard,
    ).toHaveBeenCalledTimes(2)

    await waitForDashboard()

  })


  // ========================================
  // ASYNCHRONOUS REQUEST SAFETY
  // ========================================

  it('ignores outdated successful requests', async () => {

    const oldRequest =
      createDeferred<DashboardData>()

    mockGetDashboard
      .mockReturnValueOnce(
        oldRequest.promise,
      )
      .mockResolvedValueOnce({

        ...dashboardData,

        summary: {
          ...summary,
          active_customers: 999,
        },

      })

    const {
      rerender,
    } = renderDashboard()

    rerender(
      <DashboardPage token="new-token" />,
    )

    await waitForDashboard()

    expect(
      getMetric('Clientes activos'),
    ).toHaveTextContent(/^999$/)

    await act(async () => {

      oldRequest.resolve(
        dashboardData,
      )

    })

    expect(
      getMetric('Clientes activos'),
    ).toHaveTextContent(/^999$/)

  })


  it('ignores outdated failed requests', async () => {

    const oldRequest =
      createDeferred<DashboardData>()

    mockGetDashboard
      .mockReturnValueOnce(
        oldRequest.promise,
      )
      .mockResolvedValueOnce(
        dashboardData,
      )

    const {
      rerender,
    } = renderDashboard()

    rerender(
      <DashboardPage token="new-token" />,
    )

    await waitForDashboard()

    await act(async () => {

      oldRequest.reject(
        new Error('Old request failed'),
      )

    })

    expect(
      screen.getByRole('heading', {
        name: 'Dashboard',
      }),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Reintentar',
      }),
    ).not.toBeInTheDocument()

  })


  it('ignores successful requests after unmounting', async () => {

    const request =
      createDeferred<DashboardData>()

    mockGetDashboard.mockReturnValueOnce(
      request.promise,
    )

    const {
      unmount,
      container,
    } = renderDashboard()

    unmount()

    await act(async () => {

      request.resolve(dashboardData)

    })

    expect(
      container,
    ).toBeEmptyDOMElement()

  })


  it('ignores failed requests after unmounting', async () => {

    const request =
      createDeferred<DashboardData>()

    mockGetDashboard.mockReturnValueOnce(
      request.promise,
    )

    const {
      unmount,
      container,
    } = renderDashboard()

    unmount()

    await act(async () => {

      request.reject(
        new Error('Request cancelled'),
      )

    })

    expect(
      container,
    ).toBeEmptyDOMElement()

  })

})
