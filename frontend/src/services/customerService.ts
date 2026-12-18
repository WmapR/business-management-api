
import api from '../api/client'

import type {
  Customer,
  CustomerPayload,
  CustomerList,
  CustomerFilters,
} from '../types/customer'

function authConfig(token: string) {
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
}

export async function getCustomers(
  token: string,
  filters: CustomerFilters
): Promise<CustomerList> {

  const response = await api.get<CustomerList>(
    '/customers',
    {
      ...authConfig(token),
      params: filters,
    }
  )

  return response.data
}

export async function getCustomer(
  token: string,
  id: number
): Promise<Customer> {

  const response = await api.get<Customer>(
    `/customers/${id}`,
    authConfig(token)
  )

  return response.data
}

export async function createCustomer(
  token: string,
  data: CustomerPayload
): Promise<Customer> {

  const response = await api.post<Customer>(
    '/customers',
    data,
    authConfig(token)
  )

  return response.data
}

export async function updateCustomer(
  token: string,
  id: number,
  data: CustomerPayload
): Promise<Customer> {

  const response = await api.put<Customer>(
    `/customers/${id}`,
    data,
    authConfig(token)
  )

  return response.data
}

export async function deleteCustomer(
  token: string,
  id: number
): Promise<void> {

  await api.delete(
    `/customers/${id}`,
    authConfig(token)
  )
}
