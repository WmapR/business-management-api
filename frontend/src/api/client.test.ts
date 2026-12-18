
import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from 'vitest'

import {
  AxiosError,
  AxiosHeaders,
} from 'axios'

import type {
  AxiosAdapter,
  AxiosResponse,
} from 'axios'

import api, {
  setUnauthorizedHandler,
} from './client'


// ==========================================
// HELPERS
// ==========================================

const originalAdapter = api.defaults.adapter

const TOKEN = 'test-access-token'


function mockSuccess(
  data: unknown,
  status = 200,
) {

  const adapter: AxiosAdapter = async config => ({

    data,
    status,
    statusText: 'OK',
    headers: new AxiosHeaders(),
    config,

  })

  api.defaults.adapter = adapter

}


function mockHttpError(status: number) {

  const adapter: AxiosAdapter = async config => {

    const response: AxiosResponse = {

      data: {
        detail: 'Request failed',
      },

      status,
      statusText: 'Error',
      headers: new AxiosHeaders(),
      config,

    }

    throw new AxiosError(
      'Request failed',
      'ERR_BAD_REQUEST',
      config,
      undefined,
      response,
    )

  }

  api.defaults.adapter = adapter

}


function mockNetworkError() {

  const adapter: AxiosAdapter = async config => {

    throw new AxiosError(
      'Network Error',
      'ERR_NETWORK',
      config,
    )

  }

  api.defaults.adapter = adapter

}


// ==========================================
// API CLIENT TESTS
// ==========================================

describe('Axios API client', () => {

  beforeEach(() => {

    setUnauthorizedHandler(null)

  })


  afterEach(() => {

    api.defaults.adapter = originalAdapter

    setUnauthorizedHandler(null)

  })


  // ========================================
  // CONFIGURATION
  // ========================================

  it('uses the correct API base URL', () => {

    expect(
      api.defaults.baseURL,
    ).toBe('/api')

  })


  it('uses a 15-second request timeout', () => {

    expect(
      api.defaults.timeout,
    ).toBe(15000)

  })


  // Corrected test:
  // Validate the effective request headers.

  it('accepts JSON responses', async () => {

    mockSuccess({
      status: 'healthy',
    })

    const response = await api.get('/health')

    expect(
      response.config.headers.get('Accept'),
    ).toBe('application/json')

  })


  // ========================================
  // SUCCESSFUL RESPONSES
  // ========================================

  it('returns successful responses', async () => {

    mockSuccess({
      status: 'healthy',
    })

    const response = await api.get('/health')

    expect(response.status).toBe(200)

    expect(response.data).toEqual({
      status: 'healthy',
    })

  })


  it('does not invoke the handler on success', async () => {

    const handler = vi.fn()

    setUnauthorizedHandler(handler)

    mockSuccess({
      id: 1,
    })

    await api.get('/auth/me', {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
      },
    })

    expect(handler).not.toHaveBeenCalled()

  })


  // ========================================
  // HTTP 401 — UNAUTHORIZED
  // ========================================

  it('notifies the handler after HTTP 401', async () => {

    const handler = vi.fn()

    setUnauthorizedHandler(handler)

    mockHttpError(401)

    await expect(
      api.get('/auth/me', {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
      }),
    ).rejects.toMatchObject({
      response: {
        status: 401,
      },
    })

    expect(handler).toHaveBeenCalledTimes(1)

    expect(handler).toHaveBeenCalledWith(
      TOKEN,
    )

  })


  it('ignores HTTP 401 without authorization', async () => {

    const handler = vi.fn()

    setUnauthorizedHandler(handler)

    mockHttpError(401)

    await expect(
      api.post('/auth/login', {}),
    ).rejects.toMatchObject({
      response: {
        status: 401,
      },
    })

    expect(handler).not.toHaveBeenCalled()

  })


  it('ignores non-Bearer authorization', async () => {

    const handler = vi.fn()

    setUnauthorizedHandler(handler)

    mockHttpError(401)

    await expect(
      api.get('/auth/me', {
        headers: {
          Authorization: 'Basic example',
        },
      }),
    ).rejects.toMatchObject({
      response: {
        status: 401,
      },
    })

    expect(handler).not.toHaveBeenCalled()

  })


  it('rejects HTTP 401 without a registered handler', async () => {

    setUnauthorizedHandler(null)

    mockHttpError(401)

    await expect(
      api.get('/auth/me', {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
      }),
    ).rejects.toMatchObject({
      response: {
        status: 401,
      },
    })

  })


  // ========================================
  // OTHER HTTP ERRORS
  // ========================================

  it.each([
    400,
    403,
    404,
    409,
    422,
    429,
    500,
    503,
  ])(
    'does not invalidate the session on HTTP %s',
    async status => {

      const handler = vi.fn()

      setUnauthorizedHandler(handler)

      mockHttpError(status)

      await expect(
        api.get('/products', {
          headers: {
            Authorization: `Bearer ${TOKEN}`,
          },
        }),
      ).rejects.toMatchObject({
        response: {
          status,
        },
      })

      expect(
        handler,
      ).not.toHaveBeenCalled()

    },
  )


  // ========================================
  // NETWORK ERRORS
  // ========================================

  it('preserves the session after network errors', async () => {

    const handler = vi.fn()

    setUnauthorizedHandler(handler)

    mockNetworkError()

    await expect(
      api.get('/auth/me', {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
      }),
    ).rejects.toMatchObject({
      code: 'ERR_NETWORK',
    })

    expect(handler).not.toHaveBeenCalled()

  })


  it('propagates unexpected errors', async () => {

    const handler = vi.fn()

    setUnauthorizedHandler(handler)

    const error = new Error(
      'Unexpected error',
    )

    api.defaults.adapter = async () => {

      throw error

    }

    await expect(
      api.get('/health'),
    ).rejects.toBe(error)

    expect(handler).not.toHaveBeenCalled()

  })


  // ========================================
  // HANDLER MANAGEMENT
  // ========================================

  it('replaces the previous unauthorized handler', async () => {

    const firstHandler = vi.fn()

    const secondHandler = vi.fn()

    setUnauthorizedHandler(firstHandler)

    setUnauthorizedHandler(secondHandler)

    mockHttpError(401)

    await expect(
      api.get('/auth/me', {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
      }),
    ).rejects.toBeInstanceOf(AxiosError)

    expect(
      firstHandler,
    ).not.toHaveBeenCalled()

    expect(
      secondHandler,
    ).toHaveBeenCalledWith(TOKEN)

  })


  it('removes the unauthorized handler', async () => {

    const handler = vi.fn()

    setUnauthorizedHandler(handler)

    setUnauthorizedHandler(null)

    mockHttpError(401)

    await expect(
      api.get('/auth/me', {
        headers: {
          Authorization: `Bearer ${TOKEN}`,
        },
      }),
    ).rejects.toBeInstanceOf(AxiosError)

    expect(handler).not.toHaveBeenCalled()

  })


  // ========================================
  // SESSION TOKEN ISOLATION
  // ========================================

  it('passes the token associated with each request', async () => {

    const handler = vi.fn()

    setUnauthorizedHandler(handler)

    mockHttpError(401)

    for (const token of [
      'old-token',
      'new-token',
    ]) {

      await expect(
        api.get('/auth/me', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      ).rejects.toBeInstanceOf(AxiosError)

    }

    expect(
      handler,
    ).toHaveBeenNthCalledWith(
      1,
      'old-token',
    )

    expect(
      handler,
    ).toHaveBeenNthCalledWith(
      2,
      'new-token',
    )

  })

})
