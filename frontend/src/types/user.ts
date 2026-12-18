import type { User } from '../services/authService'

export type { User }

export type UserRole = 'admin' | 'user'

export interface UserCreate {
  username: string
  email: string
  password: string
}

export interface UserList {
  total: number
  offset: number
  limit: number
  items: User[]
}

export interface UserFilters {
  offset: number
  limit: number
  search?: string
}

export interface UserRoleUpdate {
  role: UserRole
}

export interface UserStatusUpdate {
  is_active: boolean
}

export interface PasswordChange {
  current_password: string
  new_password: string
}

export interface MessageResponse {
  message: string
}