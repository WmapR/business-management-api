
import { describe, expect, it, vi } from 'vitest'

import {
  render,
  screen,
  within,
  fireEvent,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import MainLayout from './MainLayout'

import type { User } from '../services/authService'


// ==========================================
// TEST DATA
// ==========================================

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

const menuItems = [
  ['Dashboard', 'dashboard'],
  ['Clientes', 'customers'],
  ['Productos', 'products'],
  ['Pedidos', 'orders'],
  ['Inventario', 'inventory'],
  ['Usuarios', 'users'],
  ['Configuración', 'settings'],
] as const


function renderLayout(
  user: User = admin,
  activePage = 'dashboard',
) {
  const onNavigate = vi.fn()
  const onLogout = vi.fn()
  const interaction = userEvent.setup()

  const result = render(
    <MainLayout
      user={user}
      activePage={activePage}
      onNavigate={onNavigate}
      onLogout={onLogout}
    >
      <div>Test page content</div>
    </MainLayout>,
  )

  return {
    ...result,
    onNavigate,
    onLogout,
    interaction,
  }
}


// ==========================================
// MAIN LAYOUT TESTS
// ==========================================

describe('MainLayout', () => {

  // BRANDING AND CONTENT

  it('renders the application branding', () => {
    renderLayout()

    expect(
      screen.getByRole('heading', {
        name: 'BUSINESS',
      }),
    ).toBeInTheDocument()

    expect(
      screen.getByText('MANAGEMENT', {
        exact: true,
      }),
    ).toBeInTheDocument()
  })


  it('renders the application version', () => {
    renderLayout()

    expect(
      screen.getByText(
        'Business Management · v1.0',
      ),
    ).toBeInTheDocument()
  })


  it('renders the company name', () => {
    renderLayout()

    expect(
      screen.getByText(
        'WMSI SOFTWARE SOLUTIONS',
      ),
    ).toBeInTheDocument()
  })


  it('renders the administration header', () => {
    renderLayout()

    expect(
      screen.getByRole('heading', {
        name: 'Panel de administración',
      }),
    ).toBeInTheDocument()
  })


  it('renders the supplied page content', () => {
    renderLayout()

    expect(
      within(
        screen.getByRole('main'),
      ).getByText('Test page content'),
    ).toBeInTheDocument()
  })


  // USER INFORMATION

  it('displays the administrator username', () => {
    renderLayout()

    expect(
      screen.getByText('demo'),
    ).toBeInTheDocument()
  })


  it('displays the administrator role', () => {
    renderLayout()

    expect(
      screen.getByText('Administrador'),
    ).toBeInTheDocument()
  })


  it('displays the regular user role', () => {
    renderLayout(
      regularUser,
      'customers',
    )

    expect(
      screen.getByText('Usuario', {
        exact: true,
      }),
    ).toBeInTheDocument()
  })


  it('displays the regular username', () => {
    renderLayout(
      regularUser,
      'customers',
    )

    expect(
      screen.getByText('operator'),
    ).toBeInTheDocument()
  })


  it('generates an uppercase avatar initial', () => {
    renderLayout()

    expect(
      screen.getByText('D', {
        exact: true,
      }),
    ).toBeInTheDocument()
  })


  // ROLE-BASED MENU

  it('shows all seven modules to administrators', () => {
    renderLayout()

    const navigation = within(
      screen.getByRole('navigation'),
    )

    expect(
      navigation.getAllByRole('button'),
    ).toHaveLength(7)

    for (const [label] of menuItems) {
      expect(
        navigation.getByRole('button', {
          name: label,
        }),
      ).toBeInTheDocument()
    }
  })


  it('shows four modules to regular users', () => {
    renderLayout(
      regularUser,
      'customers',
    )

    const navigation = within(
      screen.getByRole('navigation'),
    )

    expect(
      navigation.getAllByRole('button'),
    ).toHaveLength(4)
  })


  it.each([
    'Dashboard',
    'Inventario',
    'Usuarios',
  ])(
    'hides the restricted %s module',
    label => {
      renderLayout(
        regularUser,
        'customers',
      )

      expect(
        screen.queryByRole('button', {
          name: label,
        }),
      ).not.toBeInTheDocument()
    },
  )


  it.each([
    'Clientes',
    'Productos',
    'Pedidos',
    'Configuración',
  ])(
    'allows regular users to access %s',
    label => {
      renderLayout(
        regularUser,
        'customers',
      )

      expect(
        screen.getByRole('button', {
          name: label,
        }),
      ).toBeInTheDocument()
    },
  )


  // NAVIGATION

  it.each(menuItems)(
    'navigates to %s',
    async (label, page) => {
      const {
        interaction,
        onNavigate,
      } = renderLayout()

      await interaction.click(
        screen.getByRole('button', {
          name: label,
        }),
      )

      expect(
        onNavigate,
      ).toHaveBeenCalledTimes(1)

      expect(
        onNavigate,
      ).toHaveBeenCalledWith(page)
    },
  )


  it('highlights the active module', () => {
    renderLayout(
      admin,
      'products',
    )

    expect(
      screen.getByRole('button', {
        name: 'Productos',
      }),
    ).toHaveClass('bg-blue-600')
  })


  it('does not highlight inactive modules', () => {
    renderLayout(
      admin,
      'products',
    )

    expect(
      screen.getByRole('button', {
        name: 'Clientes',
      }),
    ).not.toHaveClass('bg-blue-600')
  })


  // LOGOUT

  it('calls the logout handler', async () => {
    const {
      interaction,
      onLogout,
    } = renderLayout()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Cerrar sesión',
      }),
    )

    expect(
      onLogout,
    ).toHaveBeenCalledTimes(1)
  })


  // MOBILE MENU

  it('starts with the mobile menu closed', () => {
    renderLayout()

    expect(
      screen.getByRole('complementary'),
    ).toHaveClass('-translate-x-full')
  })


  it('opens the mobile menu', async () => {
    const {
      interaction,
    } = renderLayout()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Abrir menú',
      }),
    )

    expect(
      screen.getByRole('complementary'),
    ).toHaveClass('translate-x-0')
  })


  it('closes the mobile menu using the close button', async () => {
    const {
      interaction,
    } = renderLayout()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Abrir menú',
      }),
    )

    await interaction.click(
      screen.getByRole('button', {
        name: 'Cerrar menú',
      }),
    )

    expect(
      screen.getByRole('complementary'),
    ).toHaveClass('-translate-x-full')
  })


  it('closes the mobile menu after navigation', async () => {
    const {
      interaction,
      onNavigate,
    } = renderLayout()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Abrir menú',
      }),
    )

    await interaction.click(
      screen.getByRole('button', {
        name: 'Productos',
      }),
    )

    expect(
      onNavigate,
    ).toHaveBeenCalledWith('products')

    expect(
      screen.getByRole('complementary'),
    ).toHaveClass('-translate-x-full')
  })


  it('closes the mobile menu when clicking the overlay', async () => {
    const {
      container,
      interaction,
    } = renderLayout()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Abrir menú',
      }),
    )

    const overlay = container.querySelector(
      '[class*="bg-black/40"]',
    )

    expect(overlay).not.toBeNull()

    fireEvent.click(overlay!)

    expect(
      screen.getByRole('complementary'),
    ).toHaveClass('-translate-x-full')
  })

})
