
import { describe, expect, it, vi, beforeEach } from 'vitest'

import api from '../api/client'

import {
  getUsers,
  getUser,
  registerUser,
  updateUserRole,
  updateUserStatus,
  changePassword,
} from './userService'

import type {
  User,
  UserCreate,
  UserList,
  UserFilters,
  UserRole,
  PasswordChange,
  MessageResponse,
} from '../types/user'


vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    put: vi.fn(),
  },
}))


const mockGet = vi.mocked(api.get)
const mockPost = vi.mocked(api.post)
const mockPatch = vi.mocked(api.patch)
const mockPut = vi.mocked(api.put)

const TOKEN = 'test-access-token'

const config = {
  headers: {
    Authorization: `Bearer ${TOKEN}`,
  },
}

const user: User = {
  id: 2,
  username: 'operator',
  email: 'operator@example.com',
  role: 'user',
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const payload: UserCreate = {
  username: 'operator',
  email: 'operator@example.com',
  password: 'TestPassword123!',
}

const passwordPayload: PasswordChange = {
  current_password: 'TestPassword123!',
  new_password: 'NewTestPassword456!',
}

const userList: UserList = {
  total: 1,
  offset: 0,
  limit: 20,
  items: [user],
}


describe('userService', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })


  it('returns the user list', async () => {

    mockGet.mockResolvedValue({
      data: userList,
    })

    const filters: UserFilters = {
      offset: 0,
      limit: 20,
    }

    expect(
      await getUsers(TOKEN, filters),
    ).toEqual(userList)

    expect(mockGet).toHaveBeenCalledWith(
      '/users',
      {
        ...config,
        params: filters,
      },
    )

  })


  it('preserves user search and pagination', async () => {

    mockGet.mockResolvedValue({
      data: userList,
    })

    const filters: UserFilters = {
      offset: 10,
      limit: 10,
      search: 'operator',
    }

    await getUsers(TOKEN, filters)

    expect(mockGet).toHaveBeenCalledWith(
      '/users',
      {
        ...config,
        params: filters,
      },
    )

  })


  it('returns an individual user', async () => {

    mockGet.mockResolvedValue({
      data: user,
    })

    expect(
      await getUser(TOKEN, 2),
    ).toEqual(user)

    expect(mockGet).toHaveBeenCalledWith(
      '/users/2',
      config,
    )

  })


  it('registers a new user with authorization', async () => {

    mockPost.mockResolvedValue({
      data: user,
    })

    expect(
      await registerUser(TOKEN, payload),
    ).toEqual(user)

    expect(mockPost).toHaveBeenCalledWith(
      '/auth/register',
      payload,
      config,
    )

  })


  it('does not include an administrator role during registration', async () => {

    mockPost.mockResolvedValue({
      data: user,
    })

    await registerUser(TOKEN, payload)

    expect(
      mockPost.mock.calls[0][1],
    ).not.toHaveProperty('role')

  })


  it.each<UserRole>([
    'admin',
    'user',
  ])(
    'updates the user role to %s',
    async role => {

      const updatedUser: User = {
        ...user,
        role,
      }

      mockPatch.mockResolvedValue({
        data: updatedUser,
      })

      expect(
        await updateUserRole(
          TOKEN,
          2,
          role,
        ),
      ).toEqual(updatedUser)

      expect(mockPatch).toHaveBeenCalledWith(
        '/users/2/role',
        { role },
        config,
      )

    },
  )


  it.each([
    true,
    false,
  ])(
    'updates the active status to %s',
    async isActive => {

      const updatedUser: User = {
        ...user,
        is_active: isActive,
      }

      mockPatch.mockResolvedValue({
        data: updatedUser,
      })

      expect(
        await updateUserStatus(
          TOKEN,
          2,
          isActive,
        ),
      ).toEqual(updatedUser)

      expect(mockPatch).toHaveBeenCalledWith(
        '/users/2/status',
        {
          is_active: isActive,
        },
        config,
      )

    },
  )


  it('changes the current user password', async () => {

    const response: MessageResponse = {
      message: 'Password updated successfully',
    }

    mockPut.mockResolvedValue({
      data: response,
    })

    expect(
      await changePassword(
        TOKEN,
        passwordPayload,
      ),
    ).toEqual(response)

    expect(mockPut).toHaveBeenCalledWith(
      '/users/me/password',
      passwordPayload,
      config,
    )

  })


  it('propagates user retrieval errors', async () => {

    const error = new Error('User not found')

    mockGet.mockRejectedValue(error)

    await expect(
      getUser(TOKEN, 999),
    ).rejects.toBe(error)

  })


  it('propagates registration conflicts', async () => {

    const error = new Error(
      'Username or email already registered',
    )

    mockPost.mockRejectedValue(error)

    await expect(
      registerUser(TOKEN, payload),
    ).rejects.toBe(error)

  })


  it('propagates administrator role protection errors', async () => {

    const error = new Error(
      'Cannot remove the last active administrator',
    )

    mockPatch.mockRejectedValue(error)

    await expect(
      updateUserRole(TOKEN, 1, 'user'),
    ).rejects.toBe(error)

  })


  it('propagates user status protection errors', async () => {

    const error = new Error(
      'Cannot deactivate the last active administrator',
    )

    mockPatch.mockRejectedValue(error)

    await expect(
      updateUserStatus(TOKEN, 1, false),
    ).rejects.toBe(error)

  })


  it('propagates incorrect password errors', async () => {

    const error = new Error(
      'Incorrect current password',
    )

    mockPut.mockRejectedValue(error)

    await expect(
      changePassword(TOKEN, passwordPayload),
    ).rejects.toBe(error)

  })

})
