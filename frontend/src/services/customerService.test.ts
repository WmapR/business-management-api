
import { describe, expect, it, vi, beforeEach } from 'vitest'

import api from '../api/client'

import {
  getCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from './customerService'

import type {
  Customer,
  CustomerPayload,
  CustomerList,
  CustomerFilters,
} from '../types/customer'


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

const payload: CustomerPayload = {
  name: 'Walter Company',
  email: 'customer@example.com',
  phone: '2991234567',
  address: 'Catriel, Rio Negro',
}

const customer: Customer = {
  ...payload,
  id: 1,
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const customerList: CustomerList = {
  total: 1,
  offset: 0,
  limit: 20,
  items: [customer],
}


describe('customerService', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })


  it('returns the customer list', async () => {

    mockGet.mockResolvedValue({
      data: customerList,
    })

    const filters: CustomerFilters = {
      offset: 0,
      limit: 20,
      active_only: true,
    }

    expect(
      await getCustomers(TOKEN, filters),
    ).toEqual(customerList)

    expect(mockGet).toHaveBeenCalledWith(
      '/customers',
      {
        ...config,
        params: filters,
      },
    )

  })


  it('preserves search and pagination filters', async () => {

    mockGet.mockResolvedValue({
      data: customerList,
    })

    const filters: CustomerFilters = {
      offset: 20,
      limit: 10,
      search: 'Walter',
      active_only: false,
    }

    await getCustomers(TOKEN, filters)

    expect(mockGet).toHaveBeenCalledWith(
      '/customers',
      {
        ...config,
        params: filters,
      },
    )

  })


  it('returns an individual customer', async () => {

    mockGet.mockResolvedValue({
      data: customer,
    })

    expect(
      await getCustomer(TOKEN, 1),
    ).toEqual(customer)

    expect(mockGet).toHaveBeenCalledWith(
      '/customers/1',
      config,
    )

  })


  it('creates a customer', async () => {

    mockPost.mockResolvedValue({
      data: customer,
    })

    expect(
      await createCustomer(TOKEN, payload),
    ).toEqual(customer)

    expect(mockPost).toHaveBeenCalledWith(
      '/customers',
      payload,
      config,
    )

  })


  it('supports nullable customer fields', async () => {

    const minimalPayload: CustomerPayload = {
      name: 'New Customer',
      email: null,
      phone: null,
      address: null,
    }

    mockPost.mockResolvedValue({
      data: {
        ...customer,
        ...minimalPayload,
      },
    })

    await createCustomer(
      TOKEN,
      minimalPayload,
    )

    expect(mockPost).toHaveBeenCalledWith(
      '/customers',
      minimalPayload,
      config,
    )

  })


  it('updates a customer', async () => {

    const updatedPayload = {
      ...payload,
      name: 'Updated Company',
    }

    const updatedCustomer = {
      ...customer,
      ...updatedPayload,
    }

    mockPut.mockResolvedValue({
      data: updatedCustomer,
    })

    expect(
      await updateCustomer(
        TOKEN,
        1,
        updatedPayload,
      ),
    ).toEqual(updatedCustomer)

    expect(mockPut).toHaveBeenCalledWith(
      '/customers/1',
      updatedPayload,
      config,
    )

  })


  it('deactivates a customer', async () => {

    mockDelete.mockResolvedValue({
      status: 204,
    })

    expect(
      await deleteCustomer(TOKEN, 1),
    ).toBeUndefined()

    expect(mockDelete).toHaveBeenCalledWith(
      '/customers/1',
      config,
    )

  })


  it('propagates customer retrieval errors', async () => {

    const error = new Error('Customer not found')

    mockGet.mockRejectedValue(error)

    await expect(
      getCustomer(TOKEN, 999),
    ).rejects.toBe(error)

  })


  it('propagates customer creation errors', async () => {

    const error = new Error('Validation failed')

    mockPost.mockRejectedValue(error)

    await expect(
      createCustomer(TOKEN, payload),
    ).rejects.toBe(error)

  })


  it('propagates customer update errors', async () => {

    const error = new Error('Update failed')

    mockPut.mockRejectedValue(error)

    await expect(
      updateCustomer(TOKEN, 1, payload),
    ).rejects.toBe(error)

  })


  it('propagates customer deletion errors', async () => {

    const error = new Error('Access denied')

    mockDelete.mockRejectedValue(error)

    await expect(
      deleteCustomer(TOKEN, 1),
    ).rejects.toBe(error)

  })

})
