
import { describe, expect, it, vi, beforeEach } from 'vitest'

import api from '../api/client'

import {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from './productService'

import type {
  Product,
  ProductPayload,
  ProductCreatePayload,
  ProductList,
  ProductFilters,
} from '../types/product'


vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))


const mockGet = vi.mocked(api.get)
const mockPost = vi.mocked(api.post)
const mockPut = vi.mocked(api.put)
const mockDelete = vi.mocked(api.delete)

const TOKEN = 'test-access-token'

const config = {
  headers: {
    Authorization: `Bearer ${TOKEN}`,
  },
}

const payload: ProductPayload = {
  name: 'Industrial Electric Motor',
  description: 'Three-phase motor',
  price: '4500000.00',
}

const createPayload: ProductCreatePayload = {
  ...payload,
  stock: 10,
}

const product: Product = {
  ...createPayload,
  id: 1,
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const productList: ProductList = {
  total: 1,
  offset: 0,
  limit: 20,
  items: [product],
}


describe('productService', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })


  it('returns the product list', async () => {

    mockGet.mockResolvedValue({
      data: productList,
    })

    const filters: ProductFilters = {
      offset: 0,
      limit: 20,
      active_only: true,
    }

    expect(
      await getProducts(TOKEN, filters),
    ).toEqual(productList)

    expect(mockGet).toHaveBeenCalledWith(
      '/products',
      {
        ...config,
        params: filters,
      },
    )

  })


  it('preserves search and pagination filters', async () => {

    mockGet.mockResolvedValue({
      data: productList,
    })

    const filters: ProductFilters = {
      offset: 20,
      limit: 10,
      search: 'Motor',
      active_only: false,
    }

    await getProducts(TOKEN, filters)

    expect(mockGet).toHaveBeenCalledWith(
      '/products',
      {
        ...config,
        params: filters,
      },
    )

  })


  it('returns an individual product', async () => {

    mockGet.mockResolvedValue({
      data: product,
    })

    expect(
      await getProduct(TOKEN, 1),
    ).toEqual(product)

    expect(mockGet).toHaveBeenCalledWith(
      '/products/1',
      config,
    )

  })


  it('creates a product with initial stock', async () => {

    mockPost.mockResolvedValue({
      data: product,
    })

    expect(
      await createProduct(TOKEN, createPayload),
    ).toEqual(product)

    expect(mockPost).toHaveBeenCalledWith(
      '/products',
      createPayload,
      config,
    )

  })


  it('creates a product without initial stock', async () => {

    const data: ProductCreatePayload = {
      ...createPayload,
      stock: 0,
    }

    mockPost.mockResolvedValue({
      data: {
        ...product,
        stock: 0,
      },
    })

    const result = await createProduct(
      TOKEN,
      data,
    )

    expect(result.stock).toBe(0)

    expect(mockPost).toHaveBeenCalledWith(
      '/products',
      data,
      config,
    )

  })


  it('preserves decimal prices as strings', async () => {

    const data: ProductCreatePayload = {
      ...createPayload,
      price: '123456.78',
    }

    mockPost.mockResolvedValue({
      data: {
        ...product,
        price: data.price,
      },
    })

    const result = await createProduct(
      TOKEN,
      data,
    )

    expect(result.price).toBe('123456.78')

    expect(mockPost).toHaveBeenCalledWith(
      '/products',
      data,
      config,
    )

  })


  it('updates product information without sending stock', async () => {

    const updatedPayload: ProductPayload = {
      ...payload,
      price: '4700000.00',
    }

    const updatedProduct = {
      ...product,
      ...updatedPayload,
    }

    mockPut.mockResolvedValue({
      data: updatedProduct,
    })

    expect(
      await updateProduct(
        TOKEN,
        1,
        updatedPayload,
      ),
    ).toEqual(updatedProduct)

    expect(mockPut).toHaveBeenCalledWith(
      '/products/1',
      updatedPayload,
      config,
    )

    expect(
      mockPut.mock.calls[0][1],
    ).not.toHaveProperty('stock')

  })


  it('deactivates a product', async () => {

    mockDelete.mockResolvedValue({
      status: 204,
    })

    expect(
      await deleteProduct(TOKEN, 1),
    ).toBeUndefined()

    expect(mockDelete).toHaveBeenCalledWith(
      '/products/1',
      config,
    )

  })


  it('propagates product retrieval errors', async () => {

    const error = new Error('Product not found')

    mockGet.mockRejectedValue(error)

    await expect(
      getProduct(TOKEN, 999),
    ).rejects.toBe(error)

  })


  it('propagates product creation errors', async () => {

    const error = new Error('Validation failed')

    mockPost.mockRejectedValue(error)

    await expect(
      createProduct(TOKEN, createPayload),
    ).rejects.toBe(error)

  })


  it('propagates product update errors', async () => {

    const error = new Error('Product is inactive')

    mockPut.mockRejectedValue(error)

    await expect(
      updateProduct(TOKEN, 1, payload),
    ).rejects.toBe(error)

  })


  it('propagates product deactivation conflicts', async () => {

    const error = new Error(
      'Cannot deactivate a product with available stock',
    )

    mockDelete.mockRejectedValue(error)

    await expect(
      deleteProduct(TOKEN, 1),
    ).rejects.toBe(error)

  })

})
