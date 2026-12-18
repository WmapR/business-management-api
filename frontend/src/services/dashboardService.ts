import api from '../api/client'

import type {
  DashboardSummary,
  LowStockProduct,
  TopProduct,
} from '../types/dashboard'

export async function getDashboard(token: string) {
  const config = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }

  const [summary, lowStock, topProducts] = await Promise.all([
    api.get<DashboardSummary>(
      '/dashboard/summary',
      config
    ),

    api.get<LowStockProduct[]>(
      '/dashboard/low-stock?threshold=5',
      config
    ),

    api.get<TopProduct[]>(
      '/dashboard/top-products',
      config
    ),
  ])

  return {
    summary: summary.data,
    lowStock: lowStock.data,
    topProducts: topProducts.data,
  }
}