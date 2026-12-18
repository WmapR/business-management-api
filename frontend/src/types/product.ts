
export interface Product {
  id: number
  name: string
  description: string | null
  price: string
  stock: number
  is_active: boolean
  created_at: string
}

export interface ProductPayload {
  name: string
  description: string | null
  price: string
}

export interface ProductCreatePayload extends ProductPayload {
  stock: number
}

export interface ProductList {
  total: number
  offset: number
  limit: number
  items: Product[]
}

export interface ProductFilters {
  offset: number
  limit: number
  search?: string
  active_only: boolean
}
