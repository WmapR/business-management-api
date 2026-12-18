
import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
  afterEach,
} from 'vitest'

import {
  render,
  screen,
  waitFor,
  act,
  fireEvent,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'

import LoginPage from './LoginPage'

import {
  login,
  getCurrentUser,
} from '../services/authService'

import type { User } from '../services/authService'


// ==========================================
// MOCK SERVICES
// ==========================================

vi.mock('../services/authService', () => ({
  login: vi.fn(),
  getCurrentUser: vi.fn(),
}))


const mockLogin = vi.mocked(login)

const mockGetCurrentUser = vi.mocked(
  getCurrentUser,
)


const mockUser: User = {
  id: 1,
  username: 'demo',
  email: 'demo@example.com',
  role: 'admin',
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}


const mockToken = {
  access_token: 'test-access-token',
  token_type: 'bearer',
}


// ==========================================
// HELPERS
// ==========================================

function createHttpError(
  status: number,
  headers: Record<string, string> = {},
) {

  return Object.assign(
    new AxiosError('Request failed'),
    {
      response: {
        status,
        headers,
        data: {},
      },
    },
  )

}


function renderLogin() {

  const onLogin = vi.fn()

  const user = userEvent.setup()

  render(
    <LoginPage onLogin={onLogin} />,
  )

  return {
    user,
    onLogin,
  }

}


async function fillCredentials(
  user: ReturnType<typeof userEvent.setup>,
  username = 'demo',
  password = 'TestPassword123!',
) {

  await user.type(
    screen.getByLabelText('Usuario', {
      exact: true,
    }),
    username,
  )

  await user.type(
    screen.getByLabelText('Contraseña', {
      exact: true,
    }),
    password,
  )

}


// ==========================================
// LOGIN TESTS
// ==========================================

describe('LoginPage', () => {

  beforeEach(() => {

    vi.resetAllMocks()

  })


  afterEach(() => {

    vi.useRealTimers()

  })


  // ========================================
  // RENDERING
  // ========================================

  it('renders the login form', () => {

    renderLogin()

    expect(
      screen.getByRole('heading', {
        name: 'Bienvenido',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByLabelText('Usuario', {
        exact: true,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByLabelText('Contraseña', {
        exact: true,
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    ).toBeEnabled()

  })


  it('hides the password by default', () => {

    renderLogin()

    expect(
      screen.getByLabelText('Contraseña', {
        exact: true,
      }),
    ).toHaveAttribute('type', 'password')

  })


  it('toggles password visibility', async () => {

    const { user } = renderLogin()

    const password = screen.getByLabelText(
      'Contraseña',
      { exact: true },
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar contraseña',
      }),
    )

    expect(password).toHaveAttribute(
      'type',
      'text',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Ocultar contraseña',
      }),
    )

    expect(password).toHaveAttribute(
      'type',
      'password',
    )

  })


  it('does not submit empty credentials', async () => {

    const { user } = renderLogin()

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    expect(mockLogin).not.toHaveBeenCalled()

  })


  // ========================================
  // SUCCESSFUL AUTHENTICATION
  // ========================================

  it('authenticates a valid user', async () => {

    mockLogin.mockResolvedValue(mockToken)

    mockGetCurrentUser.mockResolvedValue(
      mockUser,
    )

    const { user, onLogin } = renderLogin()

    await fillCredentials(user)

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    await waitFor(() => {

      expect(onLogin).toHaveBeenCalledWith(
        mockUser,
        mockToken.access_token,
      )

    })

    expect(mockLogin).toHaveBeenCalledWith(
      'demo',
      'TestPassword123!',
    )

    expect(
      mockGetCurrentUser,
    ).toHaveBeenCalledWith(
      mockToken.access_token,
    )

  })


  it('trims username whitespace', async () => {

    mockLogin.mockResolvedValue(mockToken)

    mockGetCurrentUser.mockResolvedValue(
      mockUser,
    )

    const { user } = renderLogin()

    await fillCredentials(
      user,
      '  demo  ',
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    await waitFor(() => {

      expect(mockLogin).toHaveBeenCalledWith(
        'demo',
        'TestPassword123!',
      )

    })

  })


  // ========================================
  // AUTHENTICATION ERRORS
  // ========================================

  it.each([
    [
      401,
      'Usuario o contraseña incorrectos.',
    ],
    [
      403,
      'No tenés permisos para acceder al sistema.',
    ],
    [
      422,
      'Verificá los datos ingresados.',
    ],
    [
      503,
      'El servicio no está disponible temporalmente.',
    ],
    [
      500,
      'No se pudo conectar con el servicio.',
    ],
  ])(
    'handles HTTP error %s',
    async (status, message) => {

      mockLogin.mockRejectedValue(
        createHttpError(status),
      )

      const { user, onLogin } = renderLogin()

      await fillCredentials(user)

      await user.click(
        screen.getByRole('button', {
          name: 'Iniciar sesión',
        }),
      )

      expect(
        await screen.findByRole('alert'),
      ).toHaveTextContent(message)

      expect(
        onLogin,
      ).not.toHaveBeenCalled()

      expect(
        mockGetCurrentUser,
      ).not.toHaveBeenCalled()

    },
  )


  it('handles network errors', async () => {

    mockLogin.mockRejectedValue(
      new AxiosError('Network Error'),
    )

    const { user } = renderLogin()

    await fillCredentials(user)

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No se pudo conectar con el servicio.',
    )

  })


  it('handles unexpected errors', async () => {

    mockLogin.mockRejectedValue(
      new Error('Unexpected error'),
    )

    const { user } = renderLogin()

    await fillCredentials(user)

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Ocurrió un error inesperado.',
    )

  })


  // ========================================
  // LOADING STATE
  // ========================================

  it('disables the form while authenticating', async () => {

    let resolveLogin!: (
      value: typeof mockToken,
    ) => void

    mockLogin.mockImplementation(
      () => new Promise((resolve) => {
        resolveLogin = resolve
      }),
    )

    mockGetCurrentUser.mockResolvedValue(
      mockUser,
    )

    const { user, onLogin } = renderLogin()

    await fillCredentials(user)

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    expect(
      screen.getByRole('button', {
        name: 'Verificando...',
      }),
    ).toBeDisabled()

    expect(
      screen.getByLabelText('Usuario', {
        exact: true,
      }),
    ).toBeDisabled()

    expect(
      screen.getByLabelText('Contraseña', {
        exact: true,
      }),
    ).toBeDisabled()

    await act(async () => {

      resolveLogin(mockToken)

    })

    expect(onLogin).toHaveBeenCalledTimes(1)

  })


  // ========================================
  // RATE LIMITING
  // ========================================

  it('blocks the form after HTTP 429', async () => {

    mockLogin.mockRejectedValue(
      createHttpError(429, {
        'retry-after': '900',
      }),
    )

    const { user, onLogin } = renderLogin()

    await fillCredentials(user)

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Acceso temporalmente bloqueado',
    )

    expect(
      screen.getByRole('timer'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Acceso bloqueado',
      }),
    ).toBeDisabled()

    expect(
      screen.getByLabelText('Usuario', {
        exact: true,
      }),
    ).toBeDisabled()

    expect(
      screen.getByLabelText('Contraseña', {
        exact: true,
      }),
    ).toHaveValue('')

    expect(
      onLogin,
    ).not.toHaveBeenCalled()

  })


  it('uses the default retry time when the header is missing', async () => {

    mockLogin.mockRejectedValue(
      createHttpError(429),
    )

    const { user } = renderLogin()

    await fillCredentials(user)

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    expect(
      await screen.findByRole('timer'),
    ).toHaveTextContent(
      /15:00|14:59/,
    )

  })


  it('uses the Retry-After response header', async () => {

    mockLogin.mockRejectedValue(
      createHttpError(429, {
        'retry-after': '120',
      }),
    )

    const { user } = renderLogin()

    await fillCredentials(user)

    await user.click(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    )

    expect(
      await screen.findByRole('timer'),
    ).toHaveTextContent(
      /02:00|01:59/,
    )

  })


  // ========================================
  // COUNTDOWN — FIXED FAKE TIMERS TEST
  // ========================================

  it('unlocks the form when the countdown expires', async () => {

    vi.useFakeTimers()

    mockLogin.mockRejectedValue(
      createHttpError(429, {
        'retry-after': '3',
      }),
    )

    render(
      <LoginPage onLogin={vi.fn()} />,
    )

    fireEvent.change(
      screen.getByLabelText('Usuario', {
        exact: true,
      }),
      {
        target: {
          value: 'demo',
        },
      },
    )

    fireEvent.change(
      screen.getByLabelText('Contraseña', {
        exact: true,
      }),
      {
        target: {
          value: 'TestPassword123!',
        },
      },
    )

    await act(async () => {

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Iniciar sesión',
        }),
      )

    })

    expect(
      mockLogin,
    ).toHaveBeenCalledTimes(1)

    expect(
      screen.getByRole('timer'),
    ).toHaveTextContent('00:03')

    expect(
      screen.getByRole('button', {
        name: 'Acceso bloqueado',
      }),
    ).toBeDisabled()

    expect(
      screen.getByLabelText('Usuario', {
        exact: true,
      }),
    ).toBeDisabled()

    expect(
      screen.getByLabelText('Contraseña', {
        exact: true,
      }),
    ).toBeDisabled()


    // Advance countdown by one second.

    await act(async () => {

      await vi.advanceTimersByTimeAsync(1000)

    })

    expect(
      screen.getByRole('timer'),
    ).toHaveTextContent('00:02')


    // Advance countdown by another second.

    await act(async () => {

      await vi.advanceTimersByTimeAsync(1000)

    })

    expect(
      screen.getByRole('timer'),
    ).toHaveTextContent('00:01')


    // Complete countdown.

    await act(async () => {

      await vi.advanceTimersByTimeAsync(1000)

    })

    expect(
      screen.queryByRole('timer'),
    ).not.toBeInTheDocument()

    expect(
      screen.queryByRole('alert'),
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Iniciar sesión',
      }),
    ).toBeEnabled()

    expect(
      screen.getByLabelText('Usuario', {
        exact: true,
      }),
    ).toBeEnabled()

    expect(
      screen.getByLabelText('Contraseña', {
        exact: true,
      }),
    ).toBeEnabled()

    expect(
      screen.getByLabelText('Contraseña', {
        exact: true,
      }),
    ).toHaveValue('')

  })

})
