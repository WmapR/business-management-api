
import { describe, expect, it, vi, beforeEach } from 'vitest'

import api from '../api/client'

import {
  getMovements,
  getProductMovements,
  stockEntry,
  stockExit,
} from './inventoryService'

import type {
  StockAdjustment,
  StockMovement,
  StockMovementList,
  InventoryFilters,
  MovementType,
} from '../types/inventory'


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

const payload: StockAdjustment = {
  product_id: 1,
  quantity: 5,
  reason: 'Manual stock adjustment',
}

const entry: StockMovement = {
  id: 1,
  product_id: 1,
  user_id: 1,
  order_id: null,
  movement_type: 'in',
  quantity: 5,
  previous_stock: 10,
  new_stock: 15,
  reason: payload.reason,
  created_at: '2026-12-17T12:00:00Z',
}

const exit: StockMovement = {
  ...entry,
  id: 2,
  movement_type: 'out',
  previous_stock: 15,
  new_stock: 10,
}

const movementList: StockMovementList = {
  total: 2,
  offset: 0,
  limit: 20,
  items: [entry, exit],
}


describe('inventoryService', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })


  it('returns the inventory movement list', async () => {

    mockGet.mockResolvedValue({
      data: movementList,
    })

    const filters: InventoryFilters = {
      offset: 0,
      limit: 20,
    }

    expect(
      await getMovements(TOKEN, filters),
    ).toEqual(movementList)

    expect(mockGet).toHaveBeenCalledWith(
      '/inventory/movements',
      {
        ...config,
        params: filters,
      },
    )

  })


  it.each<MovementType>([
    'in',
    'out',
  ])(
    'preserves the %s movement filter',
    async movementType => {

      mockGet.mockResolvedValue({
        data: movementList,
      })

      const filters: InventoryFilters = {
        offset: 10,
        limit: 10,
        product_id: 1,
        movement_type: movementType,
      }

      await getMovements(TOKEN, filters)

      expect(mockGet).toHaveBeenCalledWith(
        '/inventory/movements',
        {
          ...config,
          params: filters,
        },
      )

    },
  )


  it('returns product movements with default pagination', async () => {

    mockGet.mockResolvedValue({
      data: movementList,
    })

    expect(
      await getProductMovements(TOKEN, 1),
    ).toEqual(movementList)

    expect(mockGet).toHaveBeenCalledWith(
      '/inventory/products/1',
      {
        ...config,
        params: {
          offset: 0,
          limit: 20,
        },
      },
    )

  })


  it('supports custom product movement pagination', async () => {

    mockGet.mockResolvedValue({
      data: movementList,
    })

    await getProductMovements(
      TOKEN,
      1,
      30,
      15,
    )

    expect(mockGet).toHaveBeenCalledWith(
      '/inventory/products/1',
      {
        ...config,
        params: {
          offset: 30,
          limit: 15,
        },
      },
    )

  })


  it('registers a stock entry', async () => {

    mockPost.mockResolvedValue({
      data: entry,
    })

    const result = await stockEntry(
      TOKEN,
      payload,
    )

    expect(result).toEqual(entry)

    expect(mockPost).toHaveBeenCalledWith(
      '/inventory/entry',
      payload,
      config,
    )

  })


  it('registers a stock exit', async () => {

    mockPost.mockResolvedValue({
      data: exit,
    })

    const result = await stockExit(
      TOKEN,
      payload,
    )

    expect(result).toEqual(exit)

    expect(mockPost).toHaveBeenCalledWith(
      '/inventory/exit',
      payload,
      config,
    )

  })


  it('preserves server-calculated stock values', async () => {

    mockPost.mockResolvedValue({
      data: entry,
    })

    const result = await stockEntry(
      TOKEN,
      payload,
    )

    expect(result.previous_stock).toBe(10)

    expect(result.new_stock).toBe(15)

    expect(
      mockPost.mock.calls[0][1],
    ).not.toHaveProperty('new_stock')

  })


  it('preserves movements associated with orders', async () => {

    const orderMovement: StockMovement = {
      ...exit,
      order_id: 5,
      reason: 'Order confirmed',
    }

    mockGet.mockResolvedValue({
      data: {
        ...movementList,
        items: [orderMovement],
      },
    })

    const result = await getMovements(
      TOKEN,
      {
        offset: 0,
        limit: 20,
      },
    )

    expect(
      result.items[0].order_id,
    ).toBe(5)

  })


  it('propagates movement retrieval errors', async () => {

    const error = new Error('Access denied')

    mockGet.mockRejectedValue(error)

    await expect(
      getMovements(TOKEN, {
        offset: 0,
        limit: 20,
      }),
    ).rejects.toBe(error)

  })


  it('propagates missing product errors', async () => {

    const error = new Error('Product not found')

    mockGet.mockRejectedValue(error)

    await expect(
      getProductMovements(TOKEN, 999),
    ).rejects.toBe(error)

  })


  it('propagates stock entry errors', async () => {

    const error = new Error('Stock limit exceeded')

    mockPost.mockRejectedValue(error)

    await expect(
      stockEntry(TOKEN, payload),
    ).rejects.toBe(error)

  })


  it('propagates insufficient stock errors', async () => {

    const error = new Error('Insufficient stock')

    mockPost.mockRejectedValue(error)

    await expect(
      stockExit(TOKEN, payload),
    ).rejects.toBe(error)

  })

})
