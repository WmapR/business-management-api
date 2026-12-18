
import {
  describe,
  expect,
  it,
  vi,
  beforeEach,
} from 'vitest'

import {
  render,
  screen,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import type { ReactNode } from 'react'

import App from './App'

import { useAuth } from './hooks/useAuth'

import type {
  AuthContextValue,
} from './contexts/AuthContext'

import type { User } from './services/authService'


// ==========================================
// MOCK AUTHENTICATION
// ==========================================

vi.mock('./hooks/useAuth', () => ({
  useAuth: vi.fn(),
}))


vi.mock('./contexts/AuthProvider', () => ({
  default: ({
    children,
  }: {
    children: ReactNode
  }) => <>{children}</>,
}))


// ==========================================
// MOCK PAGES
// ==========================================

vi.mock('./pages/LoginPage', () => ({
  default: ({
    onLogin,
  }: {
    onLogin: (
      user: User,
      token: string,
    ) => void
  }) => (
    <div>
      <h1>Login page</h1>

      <button
        onClick={() => onLogin(
          {
            id: 1,
            username: 'demo',
            email: 'demo@example.com',
            role: 'admin',
            is_active: true,
            created_at: '2026-12-17T12:00:00Z',
          },
          'test-access-token',
        )}
      >
        Test login
      </button>
    </div>
  ),
}))


vi.mock('./pages/DashboardPage', () => ({
  default: ({
    token,
  }: {
    token: string
  }) => (
    <div>
      <h1>Dashboard page</h1>
      <span>{token}</span>
    </div>
  ),
}))


vi.mock('./pages/CustomersPage', () => ({
  default: ({
    token,
    isAdmin,
  }: {
    token: string
    isAdmin: boolean
  }) => (
    <div>
      <h1>Customers page</h1>

      <span>{token}</span>

      <span>
        {isAdmin
          ? 'Customer admin access'
          : 'Customer regular access'}
      </span>
    </div>
  ),
}))


vi.mock('./pages/ProductsPage', () => ({
  default: ({
    token,
    isAdmin,
  }: {
    token: string
    isAdmin: boolean
  }) => (
    <div>
      <h1>Products page</h1>

      <span>{token}</span>

      <span>
        {isAdmin
          ? 'Product admin access'
          : 'Product regular access'}
      </span>
    </div>
  ),
}))


vi.mock('./pages/OrdersPage', () => ({
  default: ({
    token,
    isAdmin,
  }: {
    token: string
    isAdmin: boolean
  }) => (
    <div>
      <h1>Orders page</h1>

      <span>{token}</span>

      <span>
        {isAdmin
          ? 'Order admin access'
          : 'Order regular access'}
      </span>
    </div>
  ),
}))


vi.mock('./pages/InventoryPage', () => ({
  default: ({
    token,
  }: {
    token: string
  }) => (
    <div>
      <h1>Inventory page</h1>
      <span>{token}</span>
    </div>
  ),
}))


vi.mock('./pages/UsersPage', () => ({
  default: ({
    token,
    currentUser,
    onLogout,
  }: {
    token: string
    currentUser: User
    onLogout: () => void
  }) => (
    <div>
      <h1>Users page</h1>

      <span>{token}</span>

      <span>
        Current user: {currentUser.username}
      </span>

      <button onClick={onLogout}>
        Logout from users
      </button>
    </div>
  ),
}))


vi.mock('./pages/SettingsPage', () => ({
  default: ({
    token,
    user,
    onLogout,
  }: {
    token: string
    user: User
    onLogout: () => void
  }) => (
    <div>
      <h1>Settings page</h1>

      <span>{token}</span>

      <span>
        Settings user: {user.username}
      </span>

      <button onClick={onLogout}>
        Logout from settings
      </button>
    </div>
  ),
}))


// ==========================================
// TEST DATA
// ==========================================

const mockUseAuth = vi.mocked(useAuth)

const TOKEN = 'test-access-token'

const admin: User = {
  id: 1,
  username: 'demo',
  email: 'demo@example.com',
  role: 'admin',
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const regularUser: User = {
  ...admin,
  id: 2,
  username: 'operator',
  email: 'operator@example.com',
  role: 'user',
}


function createAuthState(
  overrides: Partial<AuthContextValue> = {},
): AuthContextValue {
  return {
    session: null,
    initializing: false,
    initializationError: '',
    sessionMessage: '',
    signIn: vi.fn(),
    signOut: vi.fn(),
    retrySession: vi.fn(),
    ...overrides,
  }
}


function authenticatedState(
  user: User = admin,
) {
  return createAuthState({
    session: {
      user,
      token: TOKEN,
    },
  })
}


function renderApp(
  state: AuthContextValue = createAuthState(),
) {
  mockUseAuth.mockReturnValue(state)

  return {
    ...render(<App />),
    state,
    interaction: userEvent.setup(),
  }
}


// ==========================================
// APPLICATION TESTS
// ==========================================

describe('App', () => {

  beforeEach(() => {
    vi.resetAllMocks()
  })


  // INITIALIZATION

  it('shows the system initialization screen', () => {
    renderApp(
      createAuthState({
        initializing: true,
      }),
    )

    expect(
      screen.getByText(
        'Verificando sesión...',
      ),
    ).toBeInTheDocument()
  })


  it('displays branding during initialization', () => {
    renderApp(
      createAuthState({
        initializing: true,
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'BUSINESS MANAGEMENT',
      }),
    ).toBeInTheDocument()
  })


  it('prioritizes initialization over an existing session', () => {
    renderApp(
      createAuthState({
        initializing: true,
        session: {
          user: admin,
          token: TOKEN,
        },
      }),
    )

    expect(
      screen.getByText(
        'Verificando sesión...',
      ),
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('navigation'),
    ).not.toBeInTheDocument()
  })


  // CONNECTION ERRORS

  it('shows the connection error screen', () => {
    renderApp(
      createAuthState({
        initializationError:
          'No se pudo validar la sesión.',
      }),
    )

    expect(
      screen.getByRole('heading', {
        name: 'Servicio no disponible',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        /No se pudo validar la sesión/,
      ),
    ).toBeInTheDocument()
  })


  it('retries the server connection', async () => {
    const state = createAuthState({
      initializationError: 'Connection failed',
    })

    const {
      interaction,
    } = renderApp(state)

    await interaction.click(
      screen.getByRole('button', {
        name: 'Reintentar conexión',
      }),
    )

    expect(
      state.retrySession,
    ).toHaveBeenCalledTimes(1)
  })


  it('returns to login from a connection error', async () => {
    const state = createAuthState({
      initializationError: 'Connection failed',
    })

    const {
      interaction,
    } = renderApp(state)

    await interaction.click(
      screen.getByRole('button', {
        name: 'Volver al inicio de sesión',
      }),
    )

    expect(
      state.signOut,
    ).toHaveBeenCalledTimes(1)
  })


  // UNAUTHENTICATED ACCESS

  it('shows login when no session exists', () => {
    renderApp()

    expect(
      screen.getByRole('heading', {
        name: 'Login page',
      }),
    ).toBeInTheDocument()
  })


  it('does not render protected navigation without a session', () => {
    renderApp()

    expect(
      screen.queryByRole('navigation'),
    ).not.toBeInTheDocument()
  })


  it('does not show an empty session alert', () => {
    renderApp()

    expect(
      screen.queryByRole('alert'),
    ).not.toBeInTheDocument()
  })


  it('displays the session expiration message', () => {
    renderApp(
      createAuthState({
        sessionMessage:
          'Tu sesión ha expirado.',
      }),
    )

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Tu sesión ha expirado.',
    )
  })


  it('passes the login callback to the authentication context', async () => {
    const state = createAuthState()

    const {
      interaction,
    } = renderApp(state)

    await interaction.click(
      screen.getByRole('button', {
        name: 'Test login',
      }),
    )

    expect(
      state.signIn,
    ).toHaveBeenCalledWith(
      admin,
      TOKEN,
    )
  })


  // ADMINISTRATOR WORKSPACE

  it('opens the dashboard for administrators', async () => {
    renderApp(
      authenticatedState(),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Dashboard page',
      }),
    ).toBeInTheDocument()
  })


  it('passes the session token to the active page', async () => {
    renderApp(
      authenticatedState(),
    )

    expect(
      await screen.findByText(TOKEN),
    ).toBeInTheDocument()
  })


  it.each([
    ['Clientes', 'Customers page'],
    ['Productos', 'Products page'],
    ['Pedidos', 'Orders page'],
    ['Inventario', 'Inventory page'],
    ['Usuarios', 'Users page'],
    ['Configuración', 'Settings page'],
  ])(
    'opens the administrator module %s',
    async (label, heading) => {
      const {
        interaction,
      } = renderApp(
        authenticatedState(),
      )

      await interaction.click(
        screen.getByRole('button', {
          name: label,
        }),
      )

      expect(
        await screen.findByRole('heading', {
          name: heading,
        }),
      ).toBeInTheDocument()
    },
  )


  it.each([
    ['Clientes', 'Customer admin access'],
    ['Productos', 'Product admin access'],
    ['Pedidos', 'Order admin access'],
  ])(
    'passes administrator permissions to %s',
    async (label, permission) => {
      const {
        interaction,
      } = renderApp(
        authenticatedState(),
      )

      await interaction.click(
        screen.getByRole('button', {
          name: label,
        }),
      )

      expect(
        await screen.findByText(permission),
      ).toBeInTheDocument()
    },
  )


  it('passes the current user to user management', async () => {
    const {
      interaction,
    } = renderApp(
      authenticatedState(),
    )

    await interaction.click(
      screen.getByRole('button', {
        name: 'Usuarios',
      }),
    )

    expect(
      await screen.findByText(
        'Current user: demo',
      ),
    ).toBeInTheDocument()
  })


  it('passes the current user to settings', async () => {
    const {
      interaction,
    } = renderApp(
      authenticatedState(),
    )

    await interaction.click(
      screen.getByRole('button', {
        name: 'Configuración',
      }),
    )

    expect(
      await screen.findByText(
        'Settings user: demo',
      ),
    ).toBeInTheDocument()
  })


  // REGULAR USER WORKSPACE

  it('opens customers for regular users', async () => {
    renderApp(
      authenticatedState(regularUser),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Customers page',
      }),
    ).toBeInTheDocument()
  })


  it.each([
    'Dashboard',
    'Inventario',
    'Usuarios',
  ])(
    'does not expose the restricted %s module',
    label => {
      renderApp(
        authenticatedState(regularUser),
      )

      expect(
        screen.queryByRole('button', {
          name: label,
        }),
      ).not.toBeInTheDocument()
    },
  )


  it.each([
    ['Clientes', 'Customer regular access'],
    ['Productos', 'Product regular access'],
    ['Pedidos', 'Order regular access'],
  ])(
    'passes regular permissions to %s',
    async (label, permission) => {
      const {
        interaction,
      } = renderApp(
        authenticatedState(regularUser),
      )

      await interaction.click(
        screen.getByRole('button', {
          name: label,
        }),
      )

      expect(
        await screen.findByText(permission),
      ).toBeInTheDocument()
    },
  )


  it('allows regular users to access settings', async () => {
    const {
      interaction,
    } = renderApp(
      authenticatedState(regularUser),
    )

    await interaction.click(
      screen.getByRole('button', {
        name: 'Configuración',
      }),
    )

    expect(
      await screen.findByText(
        'Settings user: operator',
      ),
    ).toBeInTheDocument()
  })


  // PROTECTED PAGE FALLBACKS

  it.each([
    ['Dashboard', 'Dashboard page'],
    ['Inventario', 'Inventory page'],
    ['Usuarios', 'Users page'],
  ])(
    'protects %s when administrator permissions are removed',
    async (label, heading) => {
      const {
        interaction,
        rerender,
      } = renderApp(
        authenticatedState(),
      )

      await interaction.click(
        screen.getByRole('button', {
          name: label,
        }),
      )

      expect(
        await screen.findByRole('heading', {
          name: heading,
        }),
      ).toBeInTheDocument()

      mockUseAuth.mockReturnValue(
        authenticatedState({
          ...admin,
          role: 'user',
        }),
      )

      rerender(<App />)

      expect(
        await screen.findByText(
          'Customer regular access',
        ),
      ).toBeInTheDocument()

      expect(
        screen.queryByRole('heading', {
          name: heading,
        }),
      ).not.toBeInTheDocument()
    },
  )


  // LOGOUT

  it('calls signOut from the main navigation', async () => {
    const state = authenticatedState()

    const {
      interaction,
    } = renderApp(state)

    await interaction.click(
      screen.getByRole('button', {
        name: 'Cerrar sesión',
      }),
    )

    expect(
      state.signOut,
    ).toHaveBeenCalledTimes(1)
  })


  it('passes logout to the user management module', async () => {
    const state = authenticatedState()

    const {
      interaction,
    } = renderApp(state)

    await interaction.click(
      screen.getByRole('button', {
        name: 'Usuarios',
      }),
    )

    await interaction.click(
      await screen.findByRole('button', {
        name: 'Logout from users',
      }),
    )

    expect(
      state.signOut,
    ).toHaveBeenCalledTimes(1)
  })


  it('passes logout to the settings module', async () => {
    const state = authenticatedState()

    const {
      interaction,
    } = renderApp(state)

    await interaction.click(
      screen.getByRole('button', {
        name: 'Configuración',
      }),
    )

    await interaction.click(
      await screen.findByRole('button', {
        name: 'Logout from settings',
      }),
    )

    expect(
      state.signOut,
    ).toHaveBeenCalledTimes(1)
  })


  // SESSION TRANSITIONS

  it('returns to login when the session is removed', async () => {
    const {
      rerender,
    } = renderApp(
      authenticatedState(),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Dashboard page',
      }),
    ).toBeInTheDocument()

    mockUseAuth.mockReturnValue(
      createAuthState(),
    )

    rerender(<App />)

    expect(
      screen.getByRole('heading', {
        name: 'Login page',
      }),
    ).toBeInTheDocument()
  })


  it('opens the workspace after authentication', async () => {
    const {
      rerender,
    } = renderApp()

    mockUseAuth.mockReturnValue(
      authenticatedState(),
    )

    rerender(<App />)

    expect(
      await screen.findByRole('heading', {
        name: 'Dashboard page',
      }),
    ).toBeInTheDocument()
  })


  it('resets navigation when a different user signs in', async () => {
    const {
      interaction,
      rerender,
    } = renderApp(
      authenticatedState(),
    )

    await interaction.click(
      screen.getByRole('button', {
        name: 'Productos',
      }),
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Products page',
      }),
    ).toBeInTheDocument()

    mockUseAuth.mockReturnValue(
      authenticatedState(regularUser),
    )

    rerender(<App />)

    expect(
      await screen.findByRole('heading', {
        name: 'Customers page',
      }),
    ).toBeInTheDocument()
  })

})
