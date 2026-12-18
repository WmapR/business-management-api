
import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from 'vitest'

import {
  renderHook,
  waitFor,
  act,
  cleanup,
} from '@testing-library/react'

import { AxiosError } from 'axios'

import AuthProvider from './AuthProvider'

import { useAuth } from '../hooks/useAuth'

import { getCurrentUser } from '../services/authService'

import type { User } from '../services/authService'

import { setUnauthorizedHandler } from '../api/client'


// ==========================================
// MOCK SERVICES
// ==========================================

vi.mock('../services/authService', () => ({
  getCurrentUser: vi.fn(),
}))

vi.mock('../api/client', () => ({
  setUnauthorizedHandler: vi.fn(),
}))


const mockGetCurrentUser = vi.mocked(
  getCurrentUser,
)

const mockSetUnauthorizedHandler = vi.mocked(
  setUnauthorizedHandler,
)


const TOKEN_KEY = 'wmsi_business_access_token'

const TOKEN = 'test-access-token'

const NEW_TOKEN = 'new-access-token'


const mockUser: User = {
  id: 1,
  username: 'demo',
  email: 'demo@example.com',
  role: 'admin',
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}


const regularUser: User = {
  ...mockUser,
  id: 2,
  username: 'operator',
  email: 'operator@example.com',
  role: 'user',
}


// ==========================================
// HELPERS
// ==========================================

function createHttpError(status: number) {

  return Object.assign(
    new AxiosError('Request failed'),
    {
      response: {
        status,
        headers: {},
        data: {},
      },
    },
  )

}


function renderAuth() {

  return renderHook(
    () => useAuth(),
    {
      wrapper: AuthProvider,
    },
  )

}


function getUnauthorizedHandler() {

  const calls =
    mockSetUnauthorizedHandler.mock.calls

  const handler = calls
    .map(([callback]) => callback)
    .filter(callback => callback !== null)
    .at(-1)

  if (!handler) {

    throw new Error(
      'Unauthorized handler was not registered',
    )

  }

  return handler

}


// ==========================================
// AUTH PROVIDER TESTS
// ==========================================

describe('AuthProvider', () => {

  beforeEach(() => {

    vi.resetAllMocks()

    sessionStorage.clear()

  })


  afterEach(() => {

    cleanup()

    vi.restoreAllMocks()

  })


  // ========================================
  // INITIALIZATION
  // ========================================

  it('initializes without an existing session', async () => {

    const { result } = renderAuth()

    await waitFor(() => {

      expect(
        result.current.initializing,
      ).toBe(false)

    })

    expect(
      result.current.session,
    ).toBeNull()

    expect(
      result.current.initializationError,
    ).toBe('')

    expect(
      result.current.sessionMessage,
    ).toBe('')

    expect(
      mockGetCurrentUser,
    ).not.toHaveBeenCalled()

  })


  // ========================================
  // SIGN IN
  // ========================================

  it('signs in an administrator', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    expect(
      result.current.session,
    ).toEqual({
      user: mockUser,
      token: TOKEN,
    })

    expect(
      result.current.initializing,
    ).toBe(false)

    expect(
      result.current.session?.user.role,
    ).toBe('admin')

  })


  it('signs in a regular user', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        regularUser,
        TOKEN,
      )

    })

    expect(
      result.current.session?.user.role,
    ).toBe('user')

  })


  it('stores the token in session storage', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBe(TOKEN)

    expect(
      localStorage.getItem(TOKEN_KEY),
    ).toBeNull()

  })


  it('replaces an existing session', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    act(() => {

      result.current.signIn(
        regularUser,
        NEW_TOKEN,
      )

    })

    expect(
      result.current.session,
    ).toEqual({
      user: regularUser,
      token: NEW_TOKEN,
    })

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBe(NEW_TOKEN)

  })


  // ========================================
  // SIGN OUT
  // ========================================

  it('signs out the current user', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    act(() => {

      result.current.signOut()

    })

    expect(
      result.current.session,
    ).toBeNull()

    expect(
      result.current.initializing,
    ).toBe(false)

    expect(
      result.current.sessionMessage,
    ).toBe('')

    expect(
      result.current.initializationError,
    ).toBe('')

  })


  it('removes the token when signing out', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    act(() => {

      result.current.signOut()

    })

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBeNull()

  })


  // ========================================
  // SESSION RESTORATION
  // ========================================

  it('restores a valid stored session', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    mockGetCurrentUser.mockResolvedValue(
      mockUser,
    )

    const { result } = renderAuth()

    await waitFor(() => {

      expect(
        result.current.initializing,
      ).toBe(false)

    })

    expect(
      mockGetCurrentUser,
    ).toHaveBeenCalledWith(TOKEN)

    expect(
      result.current.session,
    ).toEqual({
      user: mockUser,
      token: TOKEN,
    })

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBe(TOKEN)

  })


  it('keeps initialization active while validating the token', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    let resolveUser!: (user: User) => void

    mockGetCurrentUser.mockImplementation(
      () => new Promise(resolve => {
        resolveUser = resolve
      }),
    )

    const { result } = renderAuth()

    expect(
      result.current.initializing,
    ).toBe(true)

    expect(
      result.current.session,
    ).toBeNull()

    await act(async () => {

      resolveUser(mockUser)

    })

    expect(
      result.current.initializing,
    ).toBe(false)

    expect(
      result.current.session?.user,
    ).toEqual(mockUser)

  })


  it('removes an expired stored token', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    mockGetCurrentUser.mockRejectedValue(
      createHttpError(401),
    )

    const { result } = renderAuth()

    await waitFor(() => {

      expect(
        result.current.initializing,
      ).toBe(false)

    })

    expect(
      result.current.session,
    ).toBeNull()

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBeNull()

    expect(
      result.current.sessionMessage,
    ).toBe(
      'Tu sesión ha expirado. Volvé a iniciar sesión.',
    )

  })


  it('rejects an inactive user during restoration', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    mockGetCurrentUser.mockResolvedValue({
      ...mockUser,
      is_active: false,
    })

    const { result } = renderAuth()

    await waitFor(() => {

      expect(
        result.current.initializing,
      ).toBe(false)

    })

    expect(
      result.current.session,
    ).toBeNull()

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBeNull()

    expect(
      result.current.sessionMessage,
    ).toBe(
      'Tu cuenta se encuentra desactivada.',
    )

  })


  // ========================================
  // CONNECTION ERRORS
  // ========================================

  it.each([

    new AxiosError('Network Error'),

    createHttpError(500),

    createHttpError(503),

    new Error('Unexpected error'),

  ])(
    'preserves the token after a validation error: %s',
    async error => {

      sessionStorage.setItem(
        TOKEN_KEY,
        TOKEN,
      )

      mockGetCurrentUser.mockRejectedValue(
        error,
      )

      const { result } = renderAuth()

      await waitFor(() => {

        expect(
          result.current.initializing,
        ).toBe(false)

      })

      expect(
        result.current.session,
      ).toBeNull()

      expect(
        result.current.initializationError,
      ).toBe(
        'No se pudo validar la sesión con el servidor.',
      )

      expect(
        sessionStorage.getItem(TOKEN_KEY),
      ).toBe(TOKEN)

    },
  )


  it('recovers the session after retrying', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    mockGetCurrentUser
      .mockRejectedValueOnce(
        new AxiosError('Network Error'),
      )
      .mockResolvedValueOnce(mockUser)

    const { result } = renderAuth()

    await waitFor(() => {

      expect(
        result.current.initializationError,
      ).not.toBe('')

    })

    act(() => {

      result.current.retrySession()

    })

    await waitFor(() => {

      expect(
        result.current.session,
      ).toEqual({
        user: mockUser,
        token: TOKEN,
      })

    })

    expect(
      result.current.initializationError,
    ).toBe('')

    expect(
      result.current.initializing,
    ).toBe(false)

    expect(
      mockGetCurrentUser,
    ).toHaveBeenCalledTimes(2)

  })


  // ========================================
  // UNAUTHORIZED HANDLER
  // ========================================

  it('registers the unauthorized handler', () => {

    renderAuth()

    expect(
      mockSetUnauthorizedHandler,
    ).toHaveBeenCalledWith(
      expect.any(Function),
    )

  })


  it('clears the current session after unauthorized access', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    const handler = getUnauthorizedHandler()

    act(() => {

      handler(TOKEN)

    })

    expect(
      result.current.session,
    ).toBeNull()

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBeNull()

    expect(
      result.current.sessionMessage,
    ).toBe(
      'Tu sesión ha expirado o fue invalidada. Volvé a iniciar sesión.',
    )

  })


  it('ignores unauthorized responses from previous sessions', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    act(() => {

      result.current.signIn(
        regularUser,
        NEW_TOKEN,
      )

    })

    const handler = getUnauthorizedHandler()

    act(() => {

      handler(TOKEN)

    })

    expect(
      result.current.session,
    ).toEqual({
      user: regularUser,
      token: NEW_TOKEN,
    })

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBe(NEW_TOKEN)

  })


  it('clears the previous session message after signing in again', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    const handler = getUnauthorizedHandler()

    act(() => {

      handler(TOKEN)

    })

    expect(
      result.current.sessionMessage,
    ).not.toBe('')

    act(() => {

      result.current.signIn(
        regularUser,
        NEW_TOKEN,
      )

    })

    expect(
      result.current.sessionMessage,
    ).toBe('')

    expect(
      result.current.session?.token,
    ).toBe(NEW_TOKEN)

  })


  it('unregisters the unauthorized handler when unmounted', () => {

    const { unmount } = renderAuth()

    unmount()

    expect(
      mockSetUnauthorizedHandler,
    ).toHaveBeenLastCalledWith(null)

  })


  // ========================================
  // STALE ASYNC RESPONSES
  // ========================================

  it('ignores a previous session restoration after a new login', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    let resolveUser!: (user: User) => void

    mockGetCurrentUser.mockImplementation(
      () => new Promise(resolve => {
        resolveUser = resolve
      }),
    )

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        regularUser,
        NEW_TOKEN,
      )

    })

    await act(async () => {

      resolveUser(mockUser)

    })

    expect(
      result.current.session,
    ).toEqual({
      user: regularUser,
      token: NEW_TOKEN,
    })

  })


  it('does not restore a session after signing out', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    let resolveUser!: (user: User) => void

    mockGetCurrentUser.mockImplementation(
      () => new Promise(resolve => {
        resolveUser = resolve
      }),
    )

    const { result } = renderAuth()

    act(() => {

      result.current.signOut()

    })

    await act(async () => {

      resolveUser(mockUser)

    })

    expect(
      result.current.session,
    ).toBeNull()

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBeNull()

  })


  it('ignores errors from a previous session', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    let rejectUser!: (error: Error) => void

    mockGetCurrentUser.mockImplementation(
      () => new Promise((_resolve, reject) => {
        rejectUser = reject
      }),
    )

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        regularUser,
        NEW_TOKEN,
      )

    })

    await act(async () => {

      rejectUser(
        createHttpError(401),
      )

    })

    expect(
      result.current.session?.token,
    ).toBe(NEW_TOKEN)

    expect(
      result.current.sessionMessage,
    ).toBe('')

  })


  it('ignores pending validation after unmounting', async () => {

    sessionStorage.setItem(
      TOKEN_KEY,
      TOKEN,
    )

    let resolveUser!: (user: User) => void

    mockGetCurrentUser.mockImplementation(
      () => new Promise(resolve => {
        resolveUser = resolve
      }),
    )

    const { unmount } = renderAuth()

    unmount()

    await act(async () => {

      resolveUser(mockUser)

    })

    expect(
      mockSetUnauthorizedHandler,
    ).toHaveBeenLastCalledWith(null)

    expect(
      sessionStorage.getItem(TOKEN_KEY),
    ).toBe(TOKEN)

  })


  // ========================================
  // STORAGE ERROR HANDLING
  // ========================================

  it('initializes when storage cannot be read', async () => {

    vi.spyOn(
      Storage.prototype,
      'getItem',
    ).mockImplementation(() => {

      throw new Error('Storage blocked')

    })

    const { result } = renderAuth()

    await waitFor(() => {

      expect(
        result.current.initializing,
      ).toBe(false)

    })

    expect(
      result.current.session,
    ).toBeNull()

  })


  it('keeps the session in memory when storage is blocked', () => {

    vi.spyOn(
      Storage.prototype,
      'setItem',
    ).mockImplementation(() => {

      throw new Error('Storage blocked')

    })

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    expect(
      result.current.session,
    ).toEqual({
      user: mockUser,
      token: TOKEN,
    })

  })


  it('signs out even when storage removal fails', () => {

    const { result } = renderAuth()

    act(() => {

      result.current.signIn(
        mockUser,
        TOKEN,
      )

    })

    vi.spyOn(
      Storage.prototype,
      'removeItem',
    ).mockImplementation(() => {

      throw new Error('Storage blocked')

    })

    act(() => {

      result.current.signOut()

    })

    expect(
      result.current.session,
    ).toBeNull()

    expect(
      result.current.initializing,
    ).toBe(false)

  })

})
