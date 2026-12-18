
import api from '../api/client'

import type {
  Product,
  ProductPayload,
  ProductCreatePayload,
  ProductList,
  ProductFilters,
} from '../types/product'

function authConfig(token: string) {
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
}

export async function getProducts(
  token: string,
  filters: ProductFilters
): Promise<ProductList> {

  const response = await api.get<ProductList>(
    '/products',
    {
      ...authConfig(token),
      params: filters,
    }
  )

  return response.data
}

export async function getProduct(
  token: string,
  id: number
): Promise<Product> {

  const response = await api.get<Product>(
    `/products/${id}`,
    authConfig(token)
  )

  return response.data
}

export async function createProduct(
  token: string,
  data: ProductCreatePayload
): Promise<Product> {

  const response = await api.post<Product>(
    '/products',
    data,
    authConfig(token)
  )

  return response.data
}

export async function updateProduct(
  token: string,
  id: number,
  data: ProductPayload
): Promise<Product> {

  const response = await api.put<Product>(
    `/products/${id}`,
    data,
    authConfig(token)
  )

  return response.data
}

export async function deleteProduct(
  token: string,
  id: number
): Promise<void> {

  await api.delete(
    `/products/${id}`,
    authConfig(token)
  )
}
