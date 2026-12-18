
import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
} from 'vitest'

import api from '../api/client'

import {
  login,
  getCurrentUser,
} from './authService'

import type { User } from './authService'


vi.mock('../api/client', () => ({

  default: {

    post: vi.fn(),

    get: vi.fn(),

  },

}))


const mockPost = vi.mocked(api.post)

const mockGet = vi.mocked(api.get)


const mockToken = {

  access_token: 'test-access-token',

  token_type: 'bearer',

}


const mockUser: User = {

  id: 1,

  username: 'demo',

  email: 'demo@example.com',

  role: 'admin',

  is_active: true,

  created_at: '2026-12-17T12:00:00Z',

}


// ==========================================
// AUTH SERVICE TESTS
// ==========================================

describe('authService', () => {

  beforeEach(() => {

    vi.resetAllMocks()

  })


  // ========================================
  // LOGIN
  // ========================================

  it('returns the authentication token', async () => {

    mockPost.mockResolvedValue({
      data: mockToken,
    })

    const result = await login(
      'demo',
      'TestPassword123!',
    )

    expect(result).toEqual(mockToken)

  })


  it('uses the correct login endpoint', async () => {

    mockPost.mockResolvedValue({
      data: mockToken,
    })

    await login(
      'demo',
      'TestPassword123!',
    )

    expect(mockPost).toHaveBeenCalledWith(

      '/auth/login',

      expect.any(URLSearchParams),

      expect.any(Object),

    )

  })


  it('encodes the login credentials correctly', async () => {

    mockPost.mockResolvedValue({
      data: mockToken,
    })

    await login(
      'demo',
      'TestPassword123!',
    )

    const data =
      mockPost.mock.calls[0][1] as URLSearchParams

    expect(
      data.get('username'),
    ).toBe('demo')

    expect(
      data.get('password'),
    ).toBe('TestPassword123!')

  })


  it('uses form-urlencoded content type', async () => {

    mockPost.mockResolvedValue({
      data: mockToken,
    })

    await login(
      'demo',
      'TestPassword123!',
    )

    expect(mockPost).toHaveBeenCalledWith(

      '/auth/login',

      expect.any(URLSearchParams),

      {
        headers: {
          'Content-Type':
            'application/x-www-form-urlencoded',
        },
      },

    )

  })


  it('preserves special characters in credentials', async () => {

    mockPost.mockResolvedValue({
      data: mockToken,
    })

    const password = 'Test&Pass+word=123!'

    await login(
      'demo',
      password,
    )

    const data =
      mockPost.mock.calls[0][1] as URLSearchParams

    const decoded = new URLSearchParams(
      data.toString(),
    )

    expect(
      decoded.get('password'),
    ).toBe(password)

  })


  it('propagates login errors', async () => {

    const error = new Error(
      'Authentication failed',
    )

    mockPost.mockRejectedValue(error)

    await expect(
      login('demo', 'wrong-password'),
    ).rejects.toBe(error)

  })


  // ========================================
  // CURRENT USER
  // ========================================

  it('returns the current user', async () => {

    mockGet.mockResolvedValue({
      data: mockUser,
    })

    const result = await getCurrentUser(
      mockToken.access_token,
    )

    expect(result).toEqual(mockUser)

  })


  it('uses the correct user endpoint and Bearer token', async () => {

    mockGet.mockResolvedValue({
      data: mockUser,
    })

    await getCurrentUser(
      mockToken.access_token,
    )

    expect(mockGet).toHaveBeenCalledWith(

      '/auth/me',

      {
        headers: {
          Authorization:
            `Bearer ${mockToken.access_token}`,
        },
      },

    )

  })


  it('preserves the user role returned by the API', async () => {

    const regularUser: User = {

      ...mockUser,

      role: 'user',

    }

    mockGet.mockResolvedValue({
      data: regularUser,
    })

    const result = await getCurrentUser(
      mockToken.access_token,
    )

    expect(result.role).toBe('user')

  })


  it('propagates current user errors', async () => {

    const error = new Error(
      'Invalid token',
    )

    mockGet.mockRejectedValue(error)

    await expect(
      getCurrentUser('invalid-token'),
    ).rejects.toBe(error)

  })

})
