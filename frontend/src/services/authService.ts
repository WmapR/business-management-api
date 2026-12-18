
import api from '../api/client'

export interface User {
  id: number
  username: string
  email: string
  role: 'admin' | 'user'
  is_active: boolean
  created_at: string
}

interface TokenResponse {
  access_token: string
  token_type: string
}

export async function login(
  username: string,
  password: string
): Promise<TokenResponse> {
  const data = new URLSearchParams()

  data.append('username', username)
  data.append('password', password)

  const response = await api.post<TokenResponse>(
    '/auth/login',
    data,
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    }
  )

  return response.data
}

export async function getCurrentUser(
  token: string
): Promise<User> {
  const response = await api.get<User>('/auth/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  return response.data
}
