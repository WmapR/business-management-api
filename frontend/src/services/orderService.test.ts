
import { describe, expect, it, vi, beforeEach } from 'vitest'

import api from '../api/client'

import {
  getOrders,
  getOrder,
  createOrder,
  confirmOrder,
  cancelOrder,
} from './orderService'

import type {
  Order,
  OrderCreate,
  OrderList,
  OrderFilters,
  OrderStatus,
} from '../types/order'


vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))


const mockGet = vi.mocked(api.get)
const mockPost = vi.mocked(api.post)

const TOKEN = 'test-access-token'

const config = {
  headers: {
    Authorization: `Bearer ${TOKEN}`,
  },
}

const DATE = '2026-12-17T12:00:00Z'

const payload: OrderCreate = {
  customer_id: 1,
  items: [
    {
      product_id: 1,
      quantity: 2,
    },
  ],
}

const order: Order = {
  id: 1,
  customer_id: 1,
  user_id: 1,
  status: 'pending',
  total: '9000000.00',
  created_at: DATE,
  confirmed_at: null,
  cancelled_at: null,
  items: [
    {
      id: 1,
      product_id: 1,
      quantity: 2,
      unit_price: '4500000.00',
      subtotal: '9000000.00',
    },
  ],
}

const orderList: OrderList = {
  total: 1,
  offset: 0,
  limit: 20,
  items: [order],
}


describe('orderService', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })


  it('returns the order list', async () => {

    mockGet.mockResolvedValue({
      data: orderList,
    })

    const filters: OrderFilters = {
      offset: 0,
      limit: 20,
    }

    expect(
      await getOrders(TOKEN, filters),
    ).toEqual(orderList)

    expect(mockGet).toHaveBeenCalledWith(
      '/orders',
      {
        ...config,
        params: filters,
      },
    )

  })


  it.each<OrderStatus>([
    'pending',
    'confirmed',
    'cancelled',
  ])(
    'preserves the %s status filter',
    async status => {

      mockGet.mockResolvedValue({
        data: orderList,
      })

      const filters: OrderFilters = {
        offset: 10,
        limit: 10,
        order_status: status,
      }

      await getOrders(TOKEN, filters)

      expect(mockGet).toHaveBeenCalledWith(
        '/orders',
        {
          ...config,
          params: filters,
        },
      )

    },
  )


  it('returns an individual order', async () => {

    mockGet.mockResolvedValue({
      data: order,
    })

    expect(
      await getOrder(TOKEN, 1),
    ).toEqual(order)

    expect(mockGet).toHaveBeenCalledWith(
      '/orders/1',
      config,
    )

  })


  it('creates a pending order', async () => {

    mockPost.mockResolvedValue({
      data: order,
    })

    const result = await createOrder(
      TOKEN,
      payload,
    )

    expect(result).toEqual(order)

    expect(result.status).toBe('pending')

    expect(mockPost).toHaveBeenCalledWith(
      '/orders',
      payload,
      config,
    )

  })


  it('preserves multiple order items', async () => {

    const data: OrderCreate = {
      customer_id: 1,
      items: [
        {
          product_id: 1,
          quantity: 2,
        },
        {
          product_id: 2,
          quantity: 5,
        },
      ],
    }

    mockPost.mockResolvedValue({
      data: order,
    })

    await createOrder(TOKEN, data)

    expect(mockPost).toHaveBeenCalledWith(
      '/orders',
      data,
      config,
    )

  })


  it('does not calculate or send order prices', async () => {

    mockPost.mockResolvedValue({
      data: order,
    })

    await createOrder(TOKEN, payload)

    const sentData = mockPost.mock.calls[0][1]

    expect(sentData).not.toHaveProperty('total')

    expect(sentData).toEqual({
      customer_id: 1,
      items: [
        {
          product_id: 1,
          quantity: 2,
        },
      ],
    })

  })


  it('confirms a pending order', async () => {

    const confirmed: Order = {
      ...order,
      status: 'confirmed',
      confirmed_at: DATE,
    }

    mockPost.mockResolvedValue({
      data: confirmed,
    })

    expect(
      await confirmOrder(TOKEN, 1),
    ).toEqual(confirmed)

    expect(mockPost).toHaveBeenCalledWith(
      '/orders/1/confirm',
      null,
      config,
    )

  })


  it('cancels an order', async () => {

    const cancelled: Order = {
      ...order,
      status: 'cancelled',
      cancelled_at: DATE,
    }

    mockPost.mockResolvedValue({
      data: cancelled,
    })

    expect(
      await cancelOrder(TOKEN, 1),
    ).toEqual(cancelled)

    expect(mockPost).toHaveBeenCalledWith(
      '/orders/1/cancel',
      null,
      config,
    )

  })


  it('preserves historical order prices', async () => {

    mockGet.mockResolvedValue({
      data: order,
    })

    const result = await getOrder(TOKEN, 1)

    expect(result.total).toBe('9000000.00')

    expect(
      result.items[0].unit_price,
    ).toBe('4500000.00')

    expect(
      result.items[0].subtotal,
    ).toBe('9000000.00')

  })


  it('propagates order retrieval errors', async () => {

    const error = new Error('Order not found')

    mockGet.mockRejectedValue(error)

    await expect(
      getOrder(TOKEN, 999),
    ).rejects.toBe(error)

  })


  it('propagates order creation errors', async () => {

    const error = new Error('Invalid customer')

    mockPost.mockRejectedValue(error)

    await expect(
      createOrder(TOKEN, payload),
    ).rejects.toBe(error)

  })


  it('propagates insufficient stock errors', async () => {

    const error = new Error('Insufficient stock')

    mockPost.mockRejectedValue(error)

    await expect(
      confirmOrder(TOKEN, 1),
    ).rejects.toBe(error)

  })


  it('propagates cancellation permission errors', async () => {

    const error = new Error(
      'Administrator access required',
    )

    mockPost.mockRejectedValue(error)

    await expect(
      cancelOrder(TOKEN, 1),
    ).rejects.toBe(error)

  })

})
