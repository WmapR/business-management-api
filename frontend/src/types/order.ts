export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'cancelled'

export interface OrderItemCreate {
  product_id: number
  quantity: number
}

export interface OrderCreate {
  customer_id: number
  items: OrderItemCreate[]
}

export interface OrderItem {
  id: number
  product_id: number
  quantity: number
  unit_price: string
  subtotal: string
}

export interface Order {
  id: number
  customer_id: number
  user_id: number
  status: OrderStatus
  total: string
  created_at: string
  confirmed_at: string | null
  cancelled_at: string | null
  items: OrderItem[]
}

export interface OrderList {
  total: number
  offset: number
  limit: number
  items: Order[]
}

export interface OrderFilters {
  offset: number
  limit: number
  order_status?: OrderStatus
}