export interface DashboardSummary {
  active_customers: number
  active_products: number
  active_users: number
  total_sales: string
  confirmed_orders: number
  pending_orders: number
  cancelled_orders: number
  inventory_value: string
  total_stock: number
}

export interface LowStockProduct {
  id: number
  name: string
  stock: number
  price: string
}

export interface TopProduct {
  product_id: number
  name: string
  quantity_sold: number
  revenue: string
}