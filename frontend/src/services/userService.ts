import api from '../api/client'

import type {
  User,
  UserCreate,
  UserList,
  UserFilters,
  UserRole,
  PasswordChange,
  MessageResponse,
} from '../types/user'


function authConfig(token: string) {

  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  }
}


export async function getUsers(
  token: string,
  filters: UserFilters,
): Promise<UserList> {

  const response = await api.get<UserList>(
    '/users',
    {
      ...authConfig(token),
      params: filters,
    },
  )

  return response.data
}


export async function getUser(
  token: string,
  id: number,
): Promise<User> {

  const response = await api.get<User>(
    `/users/${id}`,
    authConfig(token),
  )

  return response.data
}


export async function registerUser(
  token: string,
  data: UserCreate,
): Promise<User> {

  const response = await api.post<User>(
    '/auth/register',
    data,
    authConfig(token),
  )

  return response.data
}


export async function updateUserRole(
  token: string,
  id: number,
  role: UserRole,
): Promise<User> {

  const response = await api.patch<User>(
    `/users/${id}/role`,
    { role },
    authConfig(token),
  )

  return response.data
}


export async function updateUserStatus(
  token: string,
  id: number,
  isActive: boolean,
): Promise<User> {

  const response = await api.patch<User>(
    `/users/${id}/status`,
    {
      is_active: isActive,
    },
    authConfig(token),
  )

  return response.data
}


export async function changePassword(
  token: string,
  data: PasswordChange,
): Promise<MessageResponse> {

  const response = await api.put<MessageResponse>(
    '/users/me/password',
    data,
    authConfig(token),
  )

  return response.data
}