
import { describe, expect, it, vi, beforeEach } from 'vitest'

import api from '../api/client'

import { getDashboard } from './dashboardService'

import type {
  DashboardSummary,
  LowStockProduct,
  TopProduct,
} from '../types/dashboard'


vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
  },
}))


const mockGet = vi.mocked(api.get)

const TOKEN = 'test-access-token'

const config = {
  headers: {
    Authorization: `Bearer ${TOKEN}`,
  },
}

const summary: DashboardSummary = {
  active_customers: 10,
  active_products: 20,
  active_users: 3,
  total_sales: '9000000.00',
  confirmed_orders: 5,
  pending_orders: 2,
  cancelled_orders: 1,
  inventory_value: '15000000.00',
  total_stock: 150,
}

const lowStock: LowStockProduct[] = [
  {
    id: 1,
    name: 'Industrial Bearing',
    stock: 3,
    price: '35000.00',
  },
]

const topProducts: TopProduct[] = [
  {
    product_id: 1,
    name: 'Industrial Electric Motor',
    quantity_sold: 2,
    revenue: '9000000.00',
  },
]


function mockDashboardResponses() {

  mockGet
    .mockResolvedValueOnce({
      data: summary,
    })
    .mockResolvedValueOnce({
      data: lowStock,
    })
    .mockResolvedValueOnce({
      data: topProducts,
    })

}


describe('dashboardService', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })


  it('returns all dashboard information', async () => {

    mockDashboardResponses()

    expect(
      await getDashboard(TOKEN),
    ).toEqual({
      summary,
      lowStock,
      topProducts,
    })

  })


  it('requests the correct summary endpoint', async () => {

    mockDashboardResponses()

    await getDashboard(TOKEN)

    expect(mockGet).toHaveBeenCalledWith(
      '/dashboard/summary',
      config,
    )

  })


  it('requests low-stock products with threshold five', async () => {

    mockDashboardResponses()

    await getDashboard(TOKEN)

    expect(mockGet).toHaveBeenCalledWith(
      '/dashboard/low-stock?threshold=5',
      config,
    )

  })


  it('requests the top products endpoint', async () => {

    mockDashboardResponses()

    await getDashboard(TOKEN)

    expect(mockGet).toHaveBeenCalledWith(
      '/dashboard/top-products',
      config,
    )

  })


  it('sends authorization to every dashboard endpoint', async () => {

    mockDashboardResponses()

    await getDashboard(TOKEN)

    expect(mockGet).toHaveBeenCalledTimes(3)

    for (const call of mockGet.mock.calls) {

      expect(call[1]).toEqual(config)

    }

  })


  it('preserves financial decimal values', async () => {

    mockDashboardResponses()

    const result = await getDashboard(TOKEN)

    expect(
      result.summary.total_sales,
    ).toBe('9000000.00')

    expect(
      result.summary.inventory_value,
    ).toBe('15000000.00')

    expect(
      result.topProducts[0].revenue,
    ).toBe('9000000.00')

  })


  it('supports empty product reports', async () => {

    mockGet
      .mockResolvedValueOnce({
        data: summary,
      })
      .mockResolvedValueOnce({
        data: [],
      })
      .mockResolvedValueOnce({
        data: [],
      })

    const result = await getDashboard(TOKEN)

    expect(result.lowStock).toEqual([])

    expect(result.topProducts).toEqual([])

  })


  it('supports a dashboard without business activity', async () => {

    const emptySummary: DashboardSummary = {
      active_customers: 0,
      active_products: 0,
      active_users: 1,
      total_sales: '0.00',
      confirmed_orders: 0,
      pending_orders: 0,
      cancelled_orders: 0,
      inventory_value: '0.00',
      total_stock: 0,
    }

    mockGet
      .mockResolvedValueOnce({
        data: emptySummary,
      })
      .mockResolvedValueOnce({
        data: [],
      })
      .mockResolvedValueOnce({
        data: [],
      })

    expect(
      await getDashboard(TOKEN),
    ).toEqual({
      summary: emptySummary,
      lowStock: [],
      topProducts: [],
    })

  })


  it.each([
    '/dashboard/summary',
    '/dashboard/low-stock?threshold=5',
    '/dashboard/top-products',
  ])(
    'propagates errors from %s',
    async failedEndpoint => {

      const error = new Error(
        'Dashboard request failed',
      )

      mockGet.mockImplementation(async url => {

        if (url === failedEndpoint) {
          throw error
        }

        return {
          data: [],
        }

      })

      await expect(
        getDashboard(TOKEN),
      ).rejects.toBe(error)

    },
  )

})
