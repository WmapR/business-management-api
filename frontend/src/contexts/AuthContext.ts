import { createContext } from 'react'

import type { User } from '../services/authService'


export interface Session {
  user: User
  token: string
}


export interface AuthContextValue {

  session: Session | null

  initializing: boolean

  initializationError: string

  sessionMessage: string

  signIn: (user: User, token: string) => void

  signOut: () => void

  retrySession: () => void
}


export const AuthContext =
  createContext<AuthContextValue | null>(null)