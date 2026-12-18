import api from '../api/client'

import type {
  Order,
  OrderCreate,
  OrderList,
  OrderFilters,
} from '../types/order'


function authConfig(token: string) {
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
}


export async function getOrders(
  token: string,
  filters: OrderFilters,
): Promise<OrderList> {

  const response = await api.get<OrderList>(
    '/orders',
    {
      ...authConfig(token),
      params: filters,
    },
  )

  return response.data
}


export async function getOrder(
  token: string,
  id: number,
): Promise<Order> {

  const response = await api.get<Order>(
    `/orders/${id}`,
    authConfig(token),
  )

  return response.data
}


export async function createOrder(
  token: string,
  data: OrderCreate,
): Promise<Order> {

  const response = await api.post<Order>(
    '/orders',
    data,
    authConfig(token),
  )

  return response.data
}


export async function confirmOrder(
  token: string,
  id: number,
): Promise<Order> {

  const response = await api.post<Order>(
    `/orders/${id}/confirm`,
    null,
    authConfig(token),
  )

  return response.data
}


export async function cancelOrder(
  token: string,
  id: number,
): Promise<Order> {

  const response = await api.post<Order>(
    `/orders/${id}/cancel`,
    null,
    authConfig(token),
  )

  return response.data
}