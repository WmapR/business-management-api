import {
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react'

import type { ReactNode } from 'react'

import axios from 'axios'

import { AuthContext } from './AuthContext'

import type { Session } from './AuthContext'

import { getCurrentUser } from '../services/authService'

import type { User } from '../services/authService'

import { setUnauthorizedHandler } from '../api/client'


const TOKEN_KEY = 'wmsi_business_access_token'


interface Props {
  children: ReactNode
}


function readToken(): string | null {

  try {

    return sessionStorage.getItem(TOKEN_KEY)

  } catch {

    return null
  }
}


function storeToken(token: string) {

  try {

    sessionStorage.setItem(TOKEN_KEY, token)

  } catch {

    // La sesión continúa en memoria.
  }
}


function removeToken() {

  try {

    sessionStorage.removeItem(TOKEN_KEY)

  } catch {

    // El almacenamiento puede estar bloqueado.
  }
}


export default function AuthProvider({
  children,
}: Props) {

  const [session, setSession] =
    useState<Session | null>(null)

  const [initializing, setInitializing] =
    useState(true)

  const [initializationError, setInitializationError] =
    useState('')

  const [sessionMessage, setSessionMessage] =
    useState('')

  const [retry, setRetry] = useState(0)

  const currentToken = useRef<string | null>(
    readToken()
  )


  // ==========================================
  // CERRAR SESIÓN
  // ==========================================

  const clearSession = useCallback(
    (message = '') => {

      currentToken.current = null

      removeToken()

      setSession(null)
      setInitializing(false)
      setInitializationError('')
      setSessionMessage(message)

    },
    [],
  )


  const signOut = useCallback(() => {

    clearSession()

  }, [clearSession])


  // ==========================================
  // INICIAR SESIÓN
  // ==========================================

  const signIn = useCallback(
    (user: User, token: string) => {

      currentToken.current = token

      storeToken(token)

      setSession({
        user,
        token,
      })

      setInitializing(false)
      setInitializationError('')
      setSessionMessage('')

    },
    [],
  )


  // ==========================================
  // INTERCEPTOR DE SESIONES INVÁLIDAS
  // ==========================================

  useEffect(() => {

    setUnauthorizedHandler(token => {

      if (token === currentToken.current) {

        clearSession(
          'Tu sesión ha expirado o fue invalidada. Volvé a iniciar sesión.'
        )
      }
    })

    return () => {

      setUnauthorizedHandler(null)
    }

  }, [clearSession])


  // ==========================================
  // RECUPERAR SESIÓN
  // ==========================================

  useEffect(() => {

    let active = true

    async function restoreSession() {

      const token = currentToken.current

      if (!token) {

        if (active) {

          setInitializing(false)
        }

        return
      }

      setInitializing(true)
      setInitializationError('')

      try {

        const user = await getCurrentUser(token)

        if (
          !active ||
          currentToken.current !== token
        ) return

        if (!user.is_active) {

          clearSession(
            'Tu cuenta se encuentra desactivada.'
          )

          return
        }

        setSession({
          user,
          token,
        })

      } catch (error) {

        if (
          !active ||
          currentToken.current !== token
        ) return

        if (
          axios.isAxiosError(error) &&
          error.response?.status === 401
        ) {

          clearSession(
            'Tu sesión ha expirado. Volvé a iniciar sesión.'
          )

        } else {

          setInitializationError(
            'No se pudo validar la sesión con el servidor.'
          )
        }

      } finally {

        if (active) {

          setInitializing(false)
        }
      }
    }

    void restoreSession()

    return () => {

      active = false
    }

  }, [retry, clearSession])


  // ==========================================
  // REINTENTAR CONEXIÓN
  // ==========================================

  const retrySession = useCallback(() => {

    setRetry(previous => previous + 1)

  }, [])


  return (

    <AuthContext.Provider
      value={{
        session,
        initializing,
        initializationError,
        sessionMessage,
        signIn,
        signOut,
        retrySession,
      }}
    >

      {children}

    </AuthContext.Provider>

  )
}