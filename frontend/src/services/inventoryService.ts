import api from '../api/client'

import type {
  StockAdjustment,
  StockMovement,
  StockMovementList,
  InventoryFilters,
} from '../types/inventory'


function authConfig(token: string) {

  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
}


export async function getMovements(
  token: string,
  filters: InventoryFilters,
): Promise<StockMovementList> {

  const response = await api.get<StockMovementList>(
    '/inventory/movements',
    {
      ...authConfig(token),
      params: filters,
    },
  )

  return response.data
}


export async function getProductMovements(
  token: string,
  productId: number,
  offset = 0,
  limit = 20,
): Promise<StockMovementList> {

  const response = await api.get<StockMovementList>(
    `/inventory/products/${productId}`,
    {
      ...authConfig(token),
      params: {
        offset,
        limit,
      },
    },
  )

  return response.data
}


export async function stockEntry(
  token: string,
  data: StockAdjustment,
): Promise<StockMovement> {

  const response = await api.post<StockMovement>(
    '/inventory/entry',
    data,
    authConfig(token),
  )

  return response.data
}


export async function stockExit(
  token: string,
  data: StockAdjustment,
): Promise<StockMovement> {

  const response = await api.post<StockMovement>(
    '/inventory/exit',
    data,
    authConfig(token),
  )

  return response.data
}