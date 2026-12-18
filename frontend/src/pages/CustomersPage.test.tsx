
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
  within,
  waitFor,
  act,
  fireEvent,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import { AxiosError } from 'axios'

import CustomersPage from './CustomersPage'

import {
  getCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} from '../services/customerService'

import type {
  Customer,
  CustomerList,
  CustomerPayload,
} from '../types/customer'


// ==========================================
// MOCK SERVICES
// ==========================================

vi.mock('../services/customerService', () => ({
  getCustomers: vi.fn(),
  createCustomer: vi.fn(),
  updateCustomer: vi.fn(),
  deleteCustomer: vi.fn(),
}))

const mockGetCustomers = vi.mocked(getCustomers)
const mockCreateCustomer = vi.mocked(createCustomer)
const mockUpdateCustomer = vi.mocked(updateCustomer)
const mockDeleteCustomer = vi.mocked(deleteCustomer)


// ==========================================
// TEST DATA
// ==========================================

const TOKEN = 'test-access-token'

const customerOne: Customer = {
  id: 1,
  name: 'Walter Company',
  email: 'walter@example.com',
  phone: '(299) 1234567',
  address: 'Catriel, Río Negro',
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const customerTwo: Customer = {
  id: 2,
  name: 'Industrial Services',
  email: 'industrial@example.com',
  phone: null,
  address: null,
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const inactiveCustomer: Customer = {
  id: 3,
  name: 'Inactive Company',
  email: null,
  phone: null,
  address: null,
  is_active: false,
  created_at: '2026-12-17T12:00:00Z',
}

const newPayload: CustomerPayload = {
  name: 'New Company',
  email: 'new@example.com',
  phone: '(299) 7654321',
  address: 'Neuquén, Argentina',
}

const newCustomer: Customer = {
  id: 4,
  ...newPayload,
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const defaultList: CustomerList = {
  total: 2,
  offset: 0,
  limit: 15,
  items: [
    customerOne,
    customerTwo,
  ],
}

const emptyList: CustomerList = {
  total: 0,
  offset: 0,
  limit: 15,
  items: [],
}


// ==========================================
// TEST HELPERS
// ==========================================

function createHttpError(
  status: number,
  detail?: unknown,
) {
  return Object.assign(
    new AxiosError('Request failed'),
    {
      response: {
        status,
        data: {
          detail,
        },
        headers: {},
      },
    },
  )
}


function createDeferred<T>() {

  let resolve!: (value: T) => void

  let reject!: (reason?: unknown) => void

  const promise = new Promise<T>(
    (resolvePromise, rejectPromise) => {
      resolve = resolvePromise
      reject = rejectPromise
    },
  )

  return {
    promise,
    resolve,
    reject,
  }
}


function renderCustomers(
  isAdmin = true,
  token = TOKEN,
) {

  const interaction = userEvent.setup()

  return {
    ...render(
      <CustomersPage
        token={token}
        isAdmin={isAdmin}
      />,
    ),
    interaction,
  }
}


async function waitForCustomers() {

  return screen.findByText(
    customerOne.name,
    { exact: true },
  )
}


function getCustomerRow(name: string) {

  return screen.getByRole('row', {
    name: new RegExp(name),
  })
}


function getCreateDialog() {

  return screen.getByRole('dialog', {
    name: 'Nuevo cliente',
  })
}


function getEditDialog() {

  return screen.getByRole('dialog', {
    name: 'Editar cliente',
  })
}


function getDeleteDialog() {

  return screen.getByRole('alertdialog', {
    name: 'Desactivar cliente',
  })
}


async function openCreate(
  interaction: ReturnType<typeof userEvent.setup>,
) {

  await interaction.click(
    screen.getByRole('button', {
      name: 'Nuevo cliente',
    }),
  )

  return getCreateDialog()
}


async function openEdit(
  interaction: ReturnType<typeof userEvent.setup>,
  customer = customerOne,
) {

  await interaction.click(
    screen.getByRole('button', {
      name: `Editar ${customer.name}`,
    }),
  )

  return getEditDialog()
}


async function openDelete(
  interaction: ReturnType<typeof userEvent.setup>,
  customer = customerOne,
) {

  await interaction.click(
    screen.getByRole('button', {
      name: `Desactivar ${customer.name}`,
    }),
  )

  return getDeleteDialog()
}


async function fillCustomerForm(
  interaction: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  payload: CustomerPayload = newPayload,
) {

  const form = within(dialog)

  const nameInput = form.getByLabelText(
    /Nombre o razón social/,
  )

  const emailInput = form.getByLabelText(
    'Correo electrónico',
  )

  const phoneInput = form.getByLabelText(
    'Teléfono',
  )

  const addressInput = form.getByLabelText(
    'Dirección',
  )

  await interaction.clear(nameInput)
  await interaction.clear(emailInput)
  await interaction.clear(phoneInput)
  await interaction.clear(addressInput)

  if (payload.name) {
    await interaction.type(
      nameInput,
      payload.name,
    )
  }

  if (payload.email) {
    await interaction.type(
      emailInput,
      payload.email,
    )
  }

  if (payload.phone) {
    await interaction.type(
      phoneInput,
      payload.phone,
    )
  }

  if (payload.address) {
    await interaction.type(
      addressInput,
      payload.address,
    )
  }
}


async function submitCustomerForm(
  interaction: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
) {

  await interaction.click(
    within(dialog).getByRole('button', {
      name: 'Guardar cliente',
    }),
  )
}


// ==========================================
// CUSTOMER PAGE TESTS
// ==========================================

describe('CustomersPage', () => {

  beforeEach(() => {

    vi.resetAllMocks()

    mockGetCustomers.mockResolvedValue(
      defaultList,
    )

    mockCreateCustomer.mockResolvedValue(
      newCustomer,
    )

    mockUpdateCustomer.mockResolvedValue(
      customerOne,
    )

    mockDeleteCustomer.mockResolvedValue(
      undefined,
    )

  })


  // ========================================
  // INITIAL RENDERING
  // ========================================

  it('renders the customers page heading', () => {

    renderCustomers()

    expect(
      screen.getByRole('heading', {
        name: 'Clientes',
        level: 1,
      }),
    ).toBeInTheDocument()

  })


  it('renders the page description', () => {

    renderCustomers()

    expect(
      screen.getByText(
        'Administración de clientes del sistema',
      ),
    ).toBeInTheDocument()

  })


  it('shows the initial loading state', async () => {

    const request =
      createDeferred<CustomerList>()

    mockGetCustomers.mockReturnValueOnce(
      request.promise,
    )

    renderCustomers()

    expect(
      screen.getByText(
        'Cargando clientes...',
      ),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(1)
    })

    await act(async () => {
      request.resolve(defaultList)
    })

    await waitForCustomers()

    expect(
      screen.queryByText(
        'Cargando clientes...',
      ),
    ).not.toBeInTheDocument()

  })


  it('requests the first page of active customers', async () => {

    renderCustomers()

    await waitForCustomers()

    expect(
      mockGetCustomers,
    ).toHaveBeenCalledWith(
      TOKEN,
      {
        offset: 0,
        limit: 15,
        search: undefined,
        active_only: true,
      },
    )

  })


  it('renders the customer table headers', async () => {

    renderCustomers()

    await waitForCustomers()

    const table = within(
      screen.getByRole('table'),
    )

    for (const name of [
      'ID',
      'Cliente',
      'Contacto',
      'Dirección',
      'Estado',
      'Acciones',
    ]) {

      expect(
        table.getByRole('columnheader', {
          name,
        }),
      ).toBeInTheDocument()

    }

  })


  it('renders all returned customers', async () => {

    renderCustomers()

    await waitForCustomers()

    expect(
      screen.getByText(customerTwo.name),
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole('row'),
    ).toHaveLength(3)

  })


  it('renders the customer identifier', async () => {

    renderCustomers()

    await waitForCustomers()

    expect(
      within(
        getCustomerRow(customerOne.name),
      ).getByText('#1'),
    ).toBeInTheDocument()

  })


  it('renders customer contact information', async () => {

    renderCustomers()

    await waitForCustomers()

    const row = within(
      getCustomerRow(customerOne.name),
    )

    expect(
      row.getByText('walter@example.com'),
    ).toBeInTheDocument()

    expect(
      row.getByText('(299) 1234567'),
    ).toBeInTheDocument()

    expect(
      row.getByText('Catriel, Río Negro'),
    ).toBeInTheDocument()

  })


  it('renders customer initials', async () => {

    renderCustomers()

    await waitForCustomers()

    expect(
      within(
        getCustomerRow(customerOne.name),
      ).getByText('W', {
        exact: true,
      }),
    ).toBeInTheDocument()

  })


  it('renders the total number of records', async () => {

    renderCustomers()

    await waitForCustomers()

    expect(
      screen.getByText(
        '2 registros encontrados',
      ),
    ).toBeInTheDocument()

  })


  it('renders the active customer status', async () => {

    renderCustomers()

    await waitForCustomers()

    expect(
      within(
        getCustomerRow(customerOne.name),
      ).getByText('Activo', {
        exact: true,
      }),
    ).toBeInTheDocument()

  })


  it('renders inactive customers and missing contact information', async () => {

    mockGetCustomers.mockResolvedValueOnce({
      total: 1,
      offset: 0,
      limit: 15,
      items: [inactiveCustomer],
    })

    renderCustomers()

    await screen.findByText(
      inactiveCustomer.name,
    )

    const row = within(
      getCustomerRow(inactiveCustomer.name),
    )

    expect(
      row.getByText('Inactivo'),
    ).toBeInTheDocument()

    expect(
      row.getAllByText('—'),
    ).toHaveLength(3)

  })


  it('renders the empty list message', async () => {

    mockGetCustomers.mockResolvedValueOnce(
      emptyList,
    )

    renderCustomers()

    expect(
      await screen.findByText(
        'No se encontraron clientes',
      ),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Agregá un cliente o modificá la búsqueda.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Mostrando 0 - 0 de 0 clientes',
      ),
    ).toBeInTheDocument()

  })


  // ========================================
  // PERMISSIONS
  // ========================================

  it('allows administrators to create customers', () => {

    renderCustomers(true)

    expect(
      screen.getByRole('button', {
        name: 'Nuevo cliente',
      }),
    ).toBeEnabled()

  })


  it('allows administrators to edit and deactivate active customers', async () => {

    renderCustomers(true)

    await waitForCustomers()

    expect(
      screen.getByRole('button', {
        name: `Editar ${customerOne.name}`,
      }),
    ).toBeEnabled()

    expect(
      screen.getByRole('button', {
        name: `Desactivar ${customerOne.name}`,
      }),
    ).toBeEnabled()

  })


  it('allows regular users to create and edit customers', async () => {

    renderCustomers(false)

    await waitForCustomers()

    expect(
      screen.getByRole('button', {
        name: 'Nuevo cliente',
      }),
    ).toBeEnabled()

    expect(
      screen.getByRole('button', {
        name: `Editar ${customerOne.name}`,
      }),
    ).toBeEnabled()

  })


  it('does not allow regular users to deactivate customers', async () => {

    renderCustomers(false)

    await waitForCustomers()

    expect(
      screen.queryByRole('button', {
        name: /Desactivar/,
      }),
    ).not.toBeInTheDocument()

  })


  it('does not allow editing or deactivating inactive customers', async () => {

    mockGetCustomers.mockResolvedValueOnce({
      ...defaultList,
      total: 3,
      items: [
        customerOne,
        customerTwo,
        inactiveCustomer,
      ],
    })

    renderCustomers(true)

    await screen.findByText(
      inactiveCustomer.name,
    )

    const row = within(
      getCustomerRow(inactiveCustomer.name),
    )

    expect(
      row.queryByRole('button', {
        name: /Editar/,
      }),
    ).not.toBeInTheDocument()

    expect(
      row.queryByRole('button', {
        name: /Desactivar/,
      }),
    ).not.toBeInTheDocument()

  })


  // ========================================
  // SEARCH AND FILTERS
  // ========================================

  it('renders the search input', () => {

    renderCustomers()

    expect(
      screen.getByRole('searchbox', {
        name: 'Buscar clientes',
      }),
    ).toBeInTheDocument()

  })


  it('searches customers by name', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    await interaction.type(
      screen.getByRole('searchbox', {
        name: 'Buscar clientes',
      }),
      'Walter',
    )

    await waitFor(() => {

      expect(
        mockGetCustomers,
      ).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: 'Walter',
          active_only: true,
        },
      )

    })

  })


  it('trims search whitespace', async () => {

    renderCustomers()

    await waitForCustomers()

    fireEvent.change(
      screen.getByRole('searchbox', {
        name: 'Buscar clientes',
      }),
      {
        target: {
          value: '  Walter  ',
        },
      },
    )

    await waitFor(() => {

      expect(
        mockGetCustomers,
      ).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: 'Walter',
          active_only: true,
        },
      )

    })

  })


  it('reloads the full list after clearing the search', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const search = screen.getByRole(
      'searchbox',
      {
        name: 'Buscar clientes',
      },
    )

    await interaction.type(
      search,
      'Walter',
    )

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(2)
    })

    await interaction.clear(search)

    await waitFor(() => {

      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(3)

      expect(
        mockGetCustomers,
      ).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: undefined,
          active_only: true,
        },
      )

    })

  })


  it('filters all customers including inactive records', async () => {

    mockGetCustomers
      .mockResolvedValueOnce(defaultList)
      .mockResolvedValueOnce({
        ...defaultList,
        total: 3,
        items: [
          customerOne,
          customerTwo,
          inactiveCustomer,
        ],
      })

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    await interaction.selectOptions(
      screen.getByRole('combobox', {
        name: 'Filtrar clientes por estado',
      }),
      'all',
    )

    expect(
      await screen.findByText(
        inactiveCustomer.name,
      ),
    ).toBeInTheDocument()

    expect(
      mockGetCustomers,
    ).toHaveBeenLastCalledWith(
      TOKEN,
      {
        offset: 0,
        limit: 15,
        search: undefined,
        active_only: false,
      },
    )

  })


  it('restores the active customers filter', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const filter = screen.getByRole(
      'combobox',
      {
        name: 'Filtrar clientes por estado',
      },
    )

    await interaction.selectOptions(
      filter,
      'all',
    )

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(2)
    })

    await interaction.selectOptions(
      filter,
      'active',
    )

    await waitFor(() => {

      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(3)

      expect(
        mockGetCustomers,
      ).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: undefined,
          active_only: true,
        },
      )

    })

  })


  it('refreshes the customer list', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Actualizar clientes',
      }),
    )

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(2)
    })

  })


  // ========================================
  // PAGINATION
  // ========================================

  it('renders the current page information', async () => {

    renderCustomers()

    await waitForCustomers()

    expect(
      screen.getByText('Página 1 de 1'),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Mostrando 1 - 2 de 2 clientes',
      ),
    ).toBeInTheDocument()

  })


  it('disables pagination when only one page exists', async () => {

    renderCustomers()

    await waitForCustomers()

    expect(
      screen.getByRole('button', {
        name: 'Página anterior',
      }),
    ).toBeDisabled()

    expect(
      screen.getByRole('button', {
        name: 'Página siguiente',
      }),
    ).toBeDisabled()

  })


  it('navigates to the next page', async () => {

    mockGetCustomers
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })
      .mockResolvedValueOnce({
        total: 16,
        offset: 15,
        limit: 15,
        items: [newCustomer],
      })

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Página siguiente',
      }),
    )

    expect(
      await screen.findByText(
        newCustomer.name,
      ),
    ).toBeInTheDocument()

    expect(
      mockGetCustomers,
    ).toHaveBeenLastCalledWith(
      TOKEN,
      {
        offset: 15,
        limit: 15,
        search: undefined,
        active_only: true,
      },
    )

    expect(
      screen.getByText('Página 2 de 2'),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Página siguiente',
      }),
    ).toBeDisabled()

  })


  it('navigates back to the previous page', async () => {

    mockGetCustomers
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })
      .mockResolvedValueOnce({
        total: 16,
        offset: 15,
        limit: 15,
        items: [newCustomer],
      })
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Página siguiente',
      }),
    )

    await screen.findByText(
      newCustomer.name,
    )

    await interaction.click(
      screen.getByRole('button', {
        name: 'Página anterior',
      }),
    )

    await waitForCustomers()

    expect(
      mockGetCustomers,
    ).toHaveBeenLastCalledWith(
      TOKEN,
      {
        offset: 0,
        limit: 15,
        search: undefined,
        active_only: true,
      },
    )

    expect(
      screen.getByText('Página 1 de 2'),
    ).toBeInTheDocument()

  })


  it('resets pagination when searching', async () => {

    mockGetCustomers
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })
      .mockResolvedValueOnce({
        total: 16,
        offset: 15,
        limit: 15,
        items: [newCustomer],
      })
      .mockResolvedValueOnce(defaultList)

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Página siguiente',
      }),
    )

    await screen.findByText(
      newCustomer.name,
    )

    await interaction.type(
      screen.getByRole('searchbox', {
        name: 'Buscar clientes',
      }),
      'Walter',
    )

    await waitFor(() => {

      expect(
        mockGetCustomers,
      ).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: 'Walter',
          active_only: true,
        },
      )

    })

  })


  // ========================================
  // CREATE CUSTOMER
  // ========================================

  it('opens the new customer dialog', async () => {

    const {
      interaction,
    } = renderCustomers()

    const dialog = await openCreate(
      interaction,
    )

    expect(dialog).toBeInTheDocument()

    expect(
      within(dialog).getByText(
        'Completá los datos del cliente',
      ),
    ).toBeInTheDocument()

  })


  it('initializes the creation form with empty values', async () => {

    const {
      interaction,
    } = renderCustomers()

    const dialog = await openCreate(
      interaction,
    )

    const form = within(dialog)

    for (const label of [
      /Nombre o razón social/,
      'Correo electrónico',
      'Teléfono',
      'Dirección',
    ]) {

      expect(
        form.getByLabelText(label),
      ).toHaveValue('')

    }

  })


  it('cancels customer creation', async () => {

    const {
      interaction,
    } = renderCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Cancelar',
      }),
    )

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

    expect(
      mockCreateCustomer,
    ).not.toHaveBeenCalled()

  })


  it('closes the customer form using the close button', async () => {

    const {
      interaction,
    } = renderCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Cerrar formulario',
      }),
    )

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

  })


  it('creates a customer with complete information', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await fillCustomerForm(
      interaction,
      dialog,
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    await waitFor(() => {

      expect(
        mockCreateCustomer,
      ).toHaveBeenCalledWith(
        TOKEN,
        newPayload,
      )

    })

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'Cliente registrado correctamente.',
    )

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(2)
    })

  })


  it('creates a customer with optional fields set to null', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await interaction.type(
      within(dialog).getByLabelText(
        /Nombre o razón social/,
      ),
      'Minimal Company',
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    await waitFor(() => {

      expect(
        mockCreateCustomer,
      ).toHaveBeenCalledWith(
        TOKEN,
        {
          name: 'Minimal Company',
          email: null,
          phone: null,
          address: null,
        },
      )

    })

    await screen.findByRole('status')

  })


  it('trims customer information before saving', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await fillCustomerForm(
      interaction,
      dialog,
      {
        name: '  New Company  ',
        email: 'new@example.com',
        phone: '  (299) 7654321  ',
        address: '  Neuquén, Argentina  ',
      },
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    await waitFor(() => {

      expect(
        mockCreateCustomer,
      ).toHaveBeenCalledWith(
        TOKEN,
        newPayload,
      )

    })

    await screen.findByRole('status')

  })


  it('rejects a name containing only whitespace', async () => {

    const {
      interaction,
    } = renderCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await interaction.type(
      within(dialog).getByLabelText(
        /Nombre o razón social/,
      ),
      '   ',
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    expect(
      within(dialog).getByRole('alert'),
    ).toHaveTextContent(
      'El nombre debe contener al menos dos caracteres.',
    )

    expect(
      mockCreateCustomer,
    ).not.toHaveBeenCalled()

  })


  it('rejects a customer name shorter than two characters', async () => {

    const {
      interaction,
    } = renderCustomers()

    const dialog = await openCreate(
      interaction,
    )

    fireEvent.change(
      within(dialog).getByLabelText(
        /Nombre o razón social/,
      ),
      {
        target: {
          value: 'A',
        },
      },
    )

    const form = dialog.querySelector('form')

    if (!form) {
      throw new Error('Customer form not found')
    }

    fireEvent.submit(form)

    expect(
      within(dialog).getByRole('alert'),
    ).toHaveTextContent(
      'El nombre debe contener al menos dos caracteres.',
    )

    expect(
      mockCreateCustomer,
    ).not.toHaveBeenCalled()

  })


  it('requires a customer name', async () => {

    const {
      interaction,
    } = renderCustomers()

    const dialog = await openCreate(
      interaction,
    )

    const nameInput = within(
      dialog,
    ).getByLabelText(
      /Nombre o razón social/,
    )

    expect(nameInput).toBeRequired()

    await submitCustomerForm(
      interaction,
      dialog,
    )

    expect(
      mockCreateCustomer,
    ).not.toHaveBeenCalled()

  })


  it('disables form actions while saving', async () => {

    const request =
      createDeferred<Customer>()

    mockCreateCustomer.mockReturnValueOnce(
      request.promise,
    )

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await interaction.type(
      within(dialog).getByLabelText(
        /Nombre o razón social/,
      ),
      'New Company',
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    expect(
      within(dialog).getByRole('button', {
        name: 'Guardando...',
      }),
    ).toBeDisabled()

    expect(
      within(dialog).getByRole('button', {
        name: 'Cancelar',
      }),
    ).toBeDisabled()

    expect(
      within(dialog).getByRole('button', {
        name: 'Cerrar formulario',
      }),
    ).toBeDisabled()

    await act(async () => {
      request.resolve(newCustomer)
    })

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'Cliente registrado correctamente.',
    )

  })


  it('keeps the form open when creation fails', async () => {

    mockCreateCustomer.mockRejectedValueOnce(
      createHttpError(
        409,
        'Customer already exists',
      ),
    )

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await interaction.type(
      within(dialog).getByLabelText(
        /Nombre o razón social/,
      ),
      'New Company',
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent(
      'Customer already exists',
    )

    expect(dialog).toBeInTheDocument()

    expect(
      within(dialog).getByRole('button', {
        name: 'Guardar cliente',
      }),
    ).toBeEnabled()

  })


  it('clears the previous form error when reopening the dialog', async () => {

    mockCreateCustomer.mockRejectedValueOnce(
      new Error('Request failed'),
    )

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openCreate(
      interaction,
    )

    await interaction.type(
      within(dialog).getByLabelText(
        /Nombre o razón social/,
      ),
      'New Company',
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    await within(dialog).findByRole('alert')

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Cancelar',
      }),
    )

    const reopened = await openCreate(
      interaction,
    )

    expect(
      within(reopened).queryByRole('alert'),
    ).not.toBeInTheDocument()

    expect(
      within(reopened).getByLabelText(
        /Nombre o razón social/,
      ),
    ).toHaveValue('')

  })


  // ========================================
  // EDIT CUSTOMER
  // ========================================

  it('opens the edit dialog with existing customer information', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openEdit(
      interaction,
    )

    const form = within(dialog)

    expect(
      form.getByLabelText(
        /Nombre o razón social/,
      ),
    ).toHaveValue(customerOne.name)

    expect(
      form.getByLabelText(
        'Correo electrónico',
      ),
    ).toHaveValue(customerOne.email)

    expect(
      form.getByLabelText('Teléfono'),
    ).toHaveValue(customerOne.phone)

    expect(
      form.getByLabelText('Dirección'),
    ).toHaveValue(customerOne.address)

  })


  it('converts null customer fields into empty form values', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openEdit(
      interaction,
      customerTwo,
    )

    expect(
      within(dialog).getByLabelText(
        'Teléfono',
      ),
    ).toHaveValue('')

    expect(
      within(dialog).getByLabelText(
        'Dirección',
      ),
    ).toHaveValue('')

  })


  it('updates an existing customer', async () => {

    const updatedPayload: CustomerPayload = {
      name: 'Walter Company Updated',
      email: 'updated@example.com',
      phone: '(299) 9999999',
      address: 'Mendoza, Argentina',
    }

    mockUpdateCustomer.mockResolvedValueOnce({
      ...customerOne,
      ...updatedPayload,
    })

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openEdit(
      interaction,
    )

    await fillCustomerForm(
      interaction,
      dialog,
      updatedPayload,
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    await waitFor(() => {

      expect(
        mockUpdateCustomer,
      ).toHaveBeenCalledWith(
        TOKEN,
        customerOne.id,
        updatedPayload,
      )

    })

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'Cliente actualizado correctamente.',
    )

    expect(
      mockCreateCustomer,
    ).not.toHaveBeenCalled()

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

  })


  it('cancels editing without saving changes', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openEdit(
      interaction,
    )

    await interaction.type(
      within(dialog).getByLabelText(
        /Nombre o razón social/,
      ),
      ' Updated',
    )

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Cancelar',
      }),
    )

    expect(
      mockUpdateCustomer,
    ).not.toHaveBeenCalled()

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

  })


  it('displays an error when updating a missing customer', async () => {

    mockUpdateCustomer.mockRejectedValueOnce(
      createHttpError(404),
    )

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openEdit(
      interaction,
    )

    await submitCustomerForm(
      interaction,
      dialog,
    )

    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent(
      'El cliente no fue encontrado.',
    )

    expect(dialog).toBeInTheDocument()

  })


  // ========================================
  // DEACTIVATE CUSTOMER
  // ========================================

  it('opens the customer deactivation confirmation', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openDelete(
      interaction,
    )

    expect(dialog).toBeInTheDocument()

    expect(
      within(dialog).getByText(
        customerOne.name,
        { exact: true },
      ),
    ).toBeInTheDocument()

    expect(dialog).toHaveTextContent(
      'conservará su historial',
    )

  })


  it('cancels customer deactivation', async () => {

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openDelete(
      interaction,
    )

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Cancelar',
      }),
    )

    expect(
      screen.queryByRole('alertdialog'),
    ).not.toBeInTheDocument()

    expect(
      mockDeleteCustomer,
    ).not.toHaveBeenCalled()

  })


  it('deactivates a customer after confirmation', async () => {

    mockGetCustomers
      .mockResolvedValueOnce(defaultList)
      .mockResolvedValueOnce({
        total: 1,
        offset: 0,
        limit: 15,
        items: [customerTwo],
      })

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openDelete(
      interaction,
    )

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Desactivar',
      }),
    )

    await waitFor(() => {

      expect(
        mockDeleteCustomer,
      ).toHaveBeenCalledWith(
        TOKEN,
        customerOne.id,
      )

    })

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'Cliente desactivado correctamente.',
    )

    expect(
      screen.queryByRole('alertdialog'),
    ).not.toBeInTheDocument()

    await waitFor(() => {

      expect(
        screen.queryByText(
          customerOne.name,
          { exact: true },
        ),
      ).not.toBeInTheDocument()

    })

  })


  it('disables confirmation actions during deactivation', async () => {

    const request =
      createDeferred<void>()

    mockDeleteCustomer.mockReturnValueOnce(
      request.promise,
    )

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openDelete(
      interaction,
    )

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Desactivar',
      }),
    )

    expect(
      within(dialog).getByRole('button', {
        name: 'Desactivar',
      }),
    ).toBeDisabled()

    expect(
      within(dialog).getByRole('button', {
        name: 'Cancelar',
      }),
    ).toBeDisabled()

    await act(async () => {
      request.resolve(undefined)
    })

    await screen.findByRole('status')

    expect(
      screen.queryByRole('alertdialog'),
    ).not.toBeInTheDocument()

  })


  it('displays a permission error when deactivation fails', async () => {

    mockDeleteCustomer.mockRejectedValueOnce(
      createHttpError(403),
    )

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    const dialog = await openDelete(
      interaction,
    )

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Desactivar',
      }),
    )

    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent(
      'No tenés permisos para realizar esta operación.',
    )

    expect(dialog).toBeInTheDocument()

    expect(
      within(dialog).getByRole('button', {
        name: 'Desactivar',
      }),
    ).toBeEnabled()

  })


  it('returns to the previous page after deleting the last customer on a page', async () => {

    mockGetCustomers
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })
      .mockResolvedValueOnce({
        total: 16,
        offset: 15,
        limit: 15,
        items: [newCustomer],
      })
      .mockResolvedValueOnce({
        ...defaultList,
        total: 15,
      })

    const {
      interaction,
    } = renderCustomers()

    await waitForCustomers()

    await interaction.click(
      screen.getByRole('button', {
        name: 'Página siguiente',
      }),
    )

    await screen.findByText(
      newCustomer.name,
    )

    const dialog = await openDelete(
      interaction,
      newCustomer,
    )

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Desactivar',
      }),
    )

    await waitForCustomers()

    expect(
      mockDeleteCustomer,
    ).toHaveBeenCalledWith(
      TOKEN,
      newCustomer.id,
    )

    expect(
      mockGetCustomers,
    ).toHaveBeenLastCalledWith(
      TOKEN,
      {
        offset: 0,
        limit: 15,
        search: undefined,
        active_only: true,
      },
    )

    expect(
      screen.getByText('Página 1 de 1'),
    ).toBeInTheDocument()

  })


  // ========================================
  // ERROR HANDLING
  // ========================================

  it.each([
    [
      401,
      'Tu sesión expiró. Volvé a iniciar sesión.',
    ],
    [
      403,
      'No tenés permisos para realizar esta operación.',
    ],
    [
      404,
      'El cliente no fue encontrado.',
    ],
    [
      422,
      'Revisá los datos ingresados en el formulario.',
    ],
  ] as const)(
    'handles HTTP error %s',
    async (status, message) => {

      mockGetCustomers.mockRejectedValueOnce(
        createHttpError(status),
      )

      renderCustomers()

      expect(
        await screen.findByRole('alert'),
      ).toHaveTextContent(message)

      expect(
        screen.getByText(
          'No se pudo cargar el listado.',
        ),
      ).toBeInTheDocument()

    },
  )


  it('displays a custom backend error message', async () => {

    mockGetCustomers.mockRejectedValueOnce(
      createHttpError(
        500,
        'Database temporarily unavailable',
      ),
    )

    renderCustomers()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'Database temporarily unavailable',
    )

  })


  it('handles non-string backend error details', async () => {

    mockGetCustomers.mockRejectedValueOnce(
      createHttpError(
        500,
        {
          message: 'Internal error',
        },
      ),
    )

    renderCustomers()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No se pudo completar la operación.',
    )

  })


  it('handles network errors', async () => {

    mockGetCustomers.mockRejectedValueOnce(
      new AxiosError(
        'Network Error',
        'ERR_NETWORK',
      ),
    )

    renderCustomers()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No se pudo completar la operación.',
    )

  })


  it('handles unexpected errors', async () => {

    mockGetCustomers.mockRejectedValueOnce(
      new Error('Unexpected error'),
    )

    renderCustomers()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No se pudo completar la operación.',
    )

  })


  it('recovers from a failed request after refreshing', async () => {

    mockGetCustomers
      .mockRejectedValueOnce(
        new Error('Request failed'),
      )
      .mockResolvedValueOnce(defaultList)

    const {
      interaction,
    } = renderCustomers()

    await screen.findByRole('alert')

    await interaction.click(
      screen.getByRole('button', {
        name: 'Actualizar clientes',
      }),
    )

    await waitForCustomers()

    expect(
      screen.queryByRole('alert'),
    ).not.toBeInTheDocument()

    expect(
      mockGetCustomers,
    ).toHaveBeenCalledTimes(2)

  })


  // ========================================
  // ASYNCHRONOUS REQUEST SAFETY
  // ========================================

  it('reloads customers when the session token changes', async () => {

    const {
      rerender,
    } = renderCustomers()

    await waitForCustomers()

    rerender(
      <CustomersPage
        token="new-token"
        isAdmin={true}
      />,
    )

    await waitFor(() => {

      expect(
        mockGetCustomers,
      ).toHaveBeenLastCalledWith(
        'new-token',
        {
          offset: 0,
          limit: 15,
          search: undefined,
          active_only: true,
        },
      )

    })

  })


  it('ignores outdated successful requests', async () => {

    const oldRequest =
      createDeferred<CustomerList>()

    mockGetCustomers
      .mockReturnValueOnce(
        oldRequest.promise,
      )
      .mockResolvedValueOnce({
        total: 1,
        offset: 0,
        limit: 15,
        items: [newCustomer],
      })

    const {
      rerender,
    } = renderCustomers()

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(1)
    })

    rerender(
      <CustomersPage
        token="new-token"
        isAdmin={true}
      />,
    )

    await screen.findByText(
      newCustomer.name,
    )

    await act(async () => {
      oldRequest.resolve(defaultList)
    })

    expect(
      screen.getByText(newCustomer.name),
    ).toBeInTheDocument()

    expect(
      screen.queryByText(customerOne.name),
    ).not.toBeInTheDocument()

  })


  it('ignores outdated failed requests', async () => {

    const oldRequest =
      createDeferred<CustomerList>()

    mockGetCustomers
      .mockReturnValueOnce(
        oldRequest.promise,
      )
      .mockResolvedValueOnce(defaultList)

    const {
      rerender,
    } = renderCustomers()

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(1)
    })

    rerender(
      <CustomersPage
        token="new-token"
        isAdmin={true}
      />,
    )

    await waitForCustomers()

    await act(async () => {

      oldRequest.reject(
        new Error('Outdated request failed'),
      )

    })

    expect(
      screen.queryByRole('alert'),
    ).not.toBeInTheDocument()

    expect(
      screen.getByText(customerOne.name),
    ).toBeInTheDocument()

  })


  it('ignores successful responses after unmounting', async () => {

    const request =
      createDeferred<CustomerList>()

    mockGetCustomers.mockReturnValueOnce(
      request.promise,
    )

    const {
      unmount,
      container,
    } = renderCustomers()

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(1)
    })

    unmount()

    await act(async () => {
      request.resolve(defaultList)
    })

    expect(
      container,
    ).toBeEmptyDOMElement()

  })


  it('ignores failed responses after unmounting', async () => {

    const request =
      createDeferred<CustomerList>()

    mockGetCustomers.mockReturnValueOnce(
      request.promise,
    )

    const {
      unmount,
      container,
    } = renderCustomers()

    await waitFor(() => {
      expect(
        mockGetCustomers,
      ).toHaveBeenCalledTimes(1)
    })

    unmount()

    await act(async () => {

      request.reject(
        new Error('Request cancelled'),
      )

    })

    expect(
      container,
    ).toBeEmptyDOMElement()

  })

})
