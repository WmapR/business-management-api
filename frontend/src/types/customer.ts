
export interface Customer {
  id: number
  name: string
  email: string | null
  phone: string | null
  address: string | null
  is_active: boolean
  created_at: string
}

export interface CustomerPayload {
  name: string
  email: string | null
  phone: string | null
  address: string | null
}

export interface CustomerList {
  total: number
  offset: number
  limit: number
  items: Customer[]
}

export interface CustomerFilters {
  offset: number
  limit: number
  search?: string
  active_only: boolean
}
