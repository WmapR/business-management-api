
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  renderHook,
} from '@testing-library/react'

import type { ReactNode } from 'react'

import { useAuth } from './useAuth'

import { AuthContext } from '../contexts/AuthContext'

import type {
  AuthContextValue,
} from '../contexts/AuthContext'


describe('useAuth', () => {

  it('throws an error outside AuthProvider', () => {

    expect(() => {

      renderHook(() => useAuth())

    }).toThrow(
      'useAuth must be used within AuthProvider',
    )

  })


  it('returns the authentication context', () => {

    const context: AuthContextValue = {

      session: null,

      initializing: false,

      initializationError: '',

      sessionMessage: '',

      signIn: vi.fn(),

      signOut: vi.fn(),

      retrySession: vi.fn(),

    }


    function Wrapper({
      children,
    }: {
      children: ReactNode
    }) {

      return (

        <AuthContext.Provider value={context}>

          {children}

        </AuthContext.Provider>

      )

    }


    const { result } = renderHook(
      () => useAuth(),
      {
        wrapper: Wrapper,
      },
    )


    expect(
      result.current,
    ).toBe(context)

  })

})
