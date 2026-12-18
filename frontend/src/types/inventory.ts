export type MovementType = 'in' | 'out'

export interface StockAdjustment {
  product_id: number
  quantity: number
  reason: string
}

export interface StockMovement {
  id: number
  product_id: number
  user_id: number
  order_id: number | null
  movement_type: MovementType
  quantity: number
  previous_stock: number
  new_stock: number
  reason: string
  created_at: string
}

export interface StockMovementList {
  total: number
  offset: number
  limit: number
  items: StockMovement[]
}

export interface InventoryFilters {
  offset: number
  limit: number
  product_id?: number
  movement_type?: MovementType
}