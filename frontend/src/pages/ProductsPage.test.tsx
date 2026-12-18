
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
  fireEvent,
  act,
} from '@testing-library/react'

import userEvent from '@testing-library/user-event'

import { AxiosError } from 'axios'

import ProductsPage from './ProductsPage'

import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../services/productService'

import type {
  Product,
  ProductList,
} from '../types/product'


// ==========================================
// MOCK SERVICES
// ==========================================

vi.mock('../services/productService', () => ({
  getProducts: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  deleteProduct: vi.fn(),
}))

const mockGetProducts = vi.mocked(getProducts)
const mockCreateProduct = vi.mocked(createProduct)
const mockUpdateProduct = vi.mocked(updateProduct)
const mockDeleteProduct = vi.mocked(deleteProduct)


// ==========================================
// TEST DATA
// ==========================================

const TOKEN = 'test-access-token'

const motor: Product = {
  id: 1,
  name: 'Industrial Electric Motor',
  description: 'Motor eléctrico industrial 5 HP',
  price: '4500000.50',
  stock: 10,
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const bearing: Product = {
  id: 2,
  name: 'Industrial Bearing 6205',
  description: 'Rodamiento industrial',
  price: '35000.00',
  stock: 5,
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const pump: Product = {
  id: 3,
  name: 'Hydraulic Pump',
  description: null,
  price: '750000.00',
  stock: 0,
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const inactiveProduct: Product = {
  id: 4,
  name: 'Inactive Product',
  description: null,
  price: '15000.00',
  stock: 0,
  is_active: false,
  created_at: '2026-12-17T12:00:00Z',
}

const newProduct: Product = {
  id: 5,
  name: 'Hydraulic Filter',
  description: 'Filtro hidráulico industrial',
  price: '125000.50',
  stock: 20,
  is_active: true,
  created_at: '2026-12-17T12:00:00Z',
}

const defaultList: ProductList = {
  total: 3,
  offset: 0,
  limit: 15,
  items: [motor, bearing, pump],
}

const emptyList: ProductList = {
  total: 0,
  offset: 0,
  limit: 15,
  items: [],
}


// ==========================================
// HELPERS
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
        data: { detail },
        headers: {},
      },
    },
  )
}

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void

  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

function renderProducts(
  isAdmin = true,
  token = TOKEN,
) {
  return {
    ...render(
      <ProductsPage
        token={token}
        isAdmin={isAdmin}
      />,
    ),
    interaction: userEvent.setup(),
  }
}

async function waitForProducts() {
  return screen.findByText(motor.name)
}

function getProductRow(name: string) {
  return screen.getByRole('row', {
    name: new RegExp(name),
  })
}

function getMetric(label: string) {
  const container =
    screen.getByText(label).parentElement

  if (!container) {
    throw new Error('Metric container not found')
  }

  return container
}

function getSearch() {
  return screen.getByRole('searchbox', {
    name: 'Buscar productos',
  })
}

function getFilter() {
  return screen.getByRole('combobox', {
    name: 'Filtrar productos',
  })
}

function getNextPage() {
  return screen.getByRole('button', {
    name: 'Página siguiente',
  })
}

function getPreviousPage() {
  return screen.getByRole('button', {
    name: 'Página anterior',
  })
}

function getRefreshButton() {
  return screen.getByRole('button', {
    name: 'Actualizar productos',
  })
}

async function openCreate(
  interaction: ReturnType<typeof userEvent.setup>,
) {
  await interaction.click(
    screen.getByRole('button', {
      name: 'Nuevo producto',
    }),
  )

  return screen.getByRole('dialog', {
    name: 'Nuevo producto',
  })
}

async function openEdit(
  interaction: ReturnType<typeof userEvent.setup>,
  product = motor,
) {
  await interaction.click(
    screen.getByRole('button', {
      name: `Editar ${product.name}`,
    }),
  )

  return screen.getByRole('dialog', {
    name: 'Editar producto',
  })
}

async function openDelete(
  interaction: ReturnType<typeof userEvent.setup>,
  product = pump,
) {
  await interaction.click(
    screen.getByRole('button', {
      name: `Desactivar ${product.name}`,
    }),
  )

  return screen.getByRole('alertdialog', {
    name: 'Desactivar producto',
  })
}

function getName(dialog: HTMLElement) {
  return within(dialog).getByLabelText(
    /Nombre del producto/,
  )
}

function getDescription(dialog: HTMLElement) {
  return within(dialog).getByLabelText(
    'Descripción',
  )
}

function getPrice(dialog: HTMLElement) {
  return within(dialog).getByLabelText(
    /Precio de venta/,
  )
}

function getStock(dialog: HTMLElement) {
  return within(dialog).getByLabelText(
    /Stock inicial|Stock disponible/,
  )
}

function fillForm(
  dialog: HTMLElement,
  values: {
    name?: string
    description?: string
    price?: string
    stock?: string
  } = {},
) {
  const data = {
    name: 'Hydraulic Filter',
    description: 'Filtro hidráulico industrial',
    price: '125.000,50',
    stock: '20',
    ...values,
  }

  fireEvent.change(getName(dialog), {
    target: { value: data.name },
  })

  fireEvent.change(getDescription(dialog), {
    target: { value: data.description },
  })

  fireEvent.change(getPrice(dialog), {
    target: { value: data.price },
  })

  const stockInput = getStock(dialog)

  if (!(stockInput as HTMLInputElement).disabled) {
    fireEvent.change(stockInput, {
      target: { value: data.stock },
    })
  }
}

function submitForm(dialog: HTMLElement) {
  const form = dialog.querySelector('form')

  if (!form) {
    throw new Error('Product form not found')
  }

  fireEvent.submit(form)
}

function getSaveButton(dialog: HTMLElement) {
  return within(dialog).getByRole('button', {
    name: 'Guardar producto',
  })
}

function getCancelButton(dialog: HTMLElement) {
  return within(dialog).getByRole('button', {
    name: 'Cancelar',
  })
}

function getDeleteButton(dialog: HTMLElement) {
  return within(dialog).getByRole('button', {
    name: 'Desactivar',
  })
}


// ==========================================
// PRODUCTS PAGE TESTS
// ==========================================

describe('ProductsPage', () => {

  beforeEach(() => {
    vi.resetAllMocks()

    mockGetProducts.mockResolvedValue(defaultList)
    mockCreateProduct.mockResolvedValue(newProduct)
    mockUpdateProduct.mockResolvedValue(motor)
    mockDeleteProduct.mockResolvedValue(undefined)
  })


  // ========================================
  // INITIAL RENDERING
  // ========================================

  it('renders the page heading', () => {
    renderProducts()

    expect(
      screen.getByRole('heading', {
        name: 'Productos',
        level: 1,
      }),
    ).toBeInTheDocument()
  })

  it('renders the page description', () => {
    renderProducts()

    expect(
      screen.getByText(
        'Administración del catálogo de productos',
      ),
    ).toBeInTheDocument()
  })

  it('renders the catalog heading', () => {
    renderProducts()

    expect(
      screen.getByRole('heading', {
        name: 'Catálogo de productos',
      }),
    ).toBeInTheDocument()
  })

  it('shows the initial loading state', async () => {
    const request = createDeferred<ProductList>()

    mockGetProducts.mockReturnValueOnce(
      request.promise,
    )

    renderProducts()

    expect(
      screen.getByText('Cargando productos...'),
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(1)
    })

    await act(async () => {
      request.resolve(defaultList)
    })

    await waitForProducts()

    expect(
      screen.queryByText('Cargando productos...'),
    ).not.toBeInTheDocument()
  })

  it('requests active products on the first page', async () => {
    renderProducts()

    await waitForProducts()

    expect(mockGetProducts).toHaveBeenCalledWith(
      TOKEN,
      {
        offset: 0,
        limit: 15,
        search: undefined,
        active_only: true,
      },
    )
  })

  it('renders the product table headers', async () => {
    renderProducts()

    await waitForProducts()

    const table = within(screen.getByRole('table'))

    for (const name of [
      'ID',
      'Producto',
      'Precio de venta',
      'Stock',
      'Estado',
      'Acciones',
    ]) {
      expect(
        table.getByRole('columnheader', { name }),
      ).toBeInTheDocument()
    }
  })

  it('renders all returned products', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      screen.getByText(bearing.name),
    ).toBeInTheDocument()

    expect(
      screen.getByText(pump.name),
    ).toBeInTheDocument()

    expect(screen.getAllByRole('row')).toHaveLength(4)
  })

  it('renders the product identifier', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getProductRow(motor.name))
        .getByText('#1'),
    ).toBeInTheDocument()
  })

  it('renders product descriptions', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      screen.getByText(
        'Motor eléctrico industrial 5 HP',
      ),
    ).toBeInTheDocument()
  })

  it('renders a fallback for missing descriptions', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getProductRow(pump.name))
        .getByText('Sin descripción'),
    ).toBeInTheDocument()
  })

  it('formats prices using Argentine currency', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getProductRow(motor.name))
        .getByText(/\$\s*4\.500\.000,50/),
    ).toBeInTheDocument()

    expect(
      within(getProductRow(bearing.name))
        .getByText(/\$\s*35\.000,00/),
    ).toBeInTheDocument()
  })

  it('renders the number of records', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      screen.getByText('3 registros encontrados'),
    ).toBeInTheDocument()
  })

  it('renders an empty catalog', async () => {
    mockGetProducts.mockResolvedValueOnce(emptyList)

    renderProducts()

    expect(
      await screen.findByText(
        'No se encontraron productos',
      ),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Registrá un producto o modificá la búsqueda.',
      ),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Mostrando 0 - 0 de 0 productos',
      ),
    ).toBeInTheDocument()
  })


  // ========================================
  // STOCK INDICATORS
  // ========================================

  it('renders the total products metric', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getMetric('Productos encontrados'))
        .getByText('3'),
    ).toBeInTheDocument()
  })

  it('calculates the total stock on the current page', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getMetric('Stock en esta página'))
        .getByText('15'),
    ).toBeInTheDocument()
  })

  it('counts products with five units or less', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getMetric('Stock bajo en esta página'))
        .getByText('2'),
    ).toBeInTheDocument()
  })

  it('renders available stock status', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getProductRow(motor.name))
        .getByText('Disponible'),
    ).toBeInTheDocument()
  })

  it('renders low stock status', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getProductRow(bearing.name))
        .getByText('Stock bajo'),
    ).toBeInTheDocument()
  })

  it('renders out of stock status', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      within(getProductRow(pump.name))
        .getByText('Sin stock'),
    ).toBeInTheDocument()
  })

  it('renders inactive product status', async () => {
    mockGetProducts.mockResolvedValueOnce({
      ...defaultList,
      total: 4,
      items: [...defaultList.items, inactiveProduct],
    })

    renderProducts()

    await screen.findByText(inactiveProduct.name)

    expect(
      within(getProductRow(inactiveProduct.name))
        .getByText('Inactivo'),
    ).toBeInTheDocument()
  })

  it('excludes inactive products from stock metrics', async () => {
    mockGetProducts.mockResolvedValueOnce({
      ...defaultList,
      total: 4,
      items: [
        ...defaultList.items,
        { ...inactiveProduct, stock: 100 },
      ],
    })

    renderProducts()

    await waitForProducts()

    expect(
      within(getMetric('Stock en esta página'))
        .getByText('15'),
    ).toBeInTheDocument()

    expect(
      within(getMetric('Stock bajo en esta página'))
        .getByText('2'),
    ).toBeInTheDocument()
  })

  it('formats large stock quantities', async () => {
    mockGetProducts.mockResolvedValueOnce({
      ...defaultList,
      total: 1,
      items: [{ ...motor, stock: 1250000 }],
    })

    renderProducts()

    await waitForProducts()

    expect(
      within(getProductRow(motor.name))
        .getByText('1.250.000'),
    ).toBeInTheDocument()
  })

  it('shows placeholder metrics while loading', () => {
    renderProducts()

    for (const label of [
      'Productos encontrados',
      'Stock en esta página',
      'Stock bajo en esta página',
    ]) {
      expect(
        within(getMetric(label)).getByText('—'),
      ).toBeInTheDocument()
    }
  })


  // ========================================
  // PERMISSIONS
  // ========================================

  it('allows administrators to create products', () => {
    renderProducts(true)

    expect(
      screen.getByRole('button', {
        name: 'Nuevo producto',
      }),
    ).toBeEnabled()
  })

  it('allows regular users to create products', () => {
    renderProducts(false)

    expect(
      screen.getByRole('button', {
        name: 'Nuevo producto',
      }),
    ).toBeEnabled()
  })

  it('allows regular users to edit active products', async () => {
    renderProducts(false)

    await waitForProducts()

    expect(
      screen.getByRole('button', {
        name: `Editar ${motor.name}`,
      }),
    ).toBeEnabled()
  })

  it('hides deactivation actions from regular users', async () => {
    renderProducts(false)

    await waitForProducts()

    expect(
      screen.queryByRole('button', {
        name: /Desactivar/,
      }),
    ).not.toBeInTheDocument()
  })

  it('disables deactivation for products with stock', async () => {
    renderProducts()

    await waitForProducts()

    const button = screen.getByRole('button', {
      name: `Desactivar ${motor.name}`,
    })

    expect(button).toBeDisabled()

    expect(button).toHaveAttribute(
      'title',
      'El producto tiene stock disponible',
    )
  })

  it('allows administrators to deactivate zero stock products', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      screen.getByRole('button', {
        name: `Desactivar ${pump.name}`,
      }),
    ).toBeEnabled()
  })

  it('does not allow actions on inactive products', async () => {
    mockGetProducts.mockResolvedValueOnce({
      ...defaultList,
      total: 4,
      items: [...defaultList.items, inactiveProduct],
    })

    renderProducts()

    await screen.findByText(inactiveProduct.name)

    const row = within(
      getProductRow(inactiveProduct.name),
    )

    expect(
      row.queryByRole('button', { name: /Editar/ }),
    ).not.toBeInTheDocument()

    expect(
      row.queryByRole('button', { name: /Desactivar/ }),
    ).not.toBeInTheDocument()
  })


  // ========================================
  // SEARCH AND FILTERS
  // ========================================

  it('renders the search input', () => {
    renderProducts()

    expect(getSearch()).toBeInTheDocument()
  })

  it('searches products by name', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.type(getSearch(), 'Motor')

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: 'Motor',
          active_only: true,
        },
      )
    })
  })

  it('trims search whitespace', async () => {
    renderProducts()

    await waitForProducts()

    fireEvent.change(getSearch(), {
      target: { value: '  Motor  ' },
    })

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: 'Motor',
          active_only: true,
        },
      )
    })
  })

  it('restores the list after clearing the search', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.type(getSearch(), 'Motor')

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(2)
    })

    await interaction.clear(getSearch())

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: undefined,
          active_only: true,
        },
      )

      expect(mockGetProducts).toHaveBeenCalledTimes(3)
    })
  })

  it('filters all products including inactive records', async () => {
    mockGetProducts
      .mockResolvedValueOnce(defaultList)
      .mockResolvedValueOnce({
        ...defaultList,
        total: 4,
        items: [...defaultList.items, inactiveProduct],
      })

    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.selectOptions(getFilter(), 'all')

    expect(
      await screen.findByText(inactiveProduct.name),
    ).toBeInTheDocument()

    expect(mockGetProducts).toHaveBeenLastCalledWith(
      TOKEN,
      {
        offset: 0,
        limit: 15,
        search: undefined,
        active_only: false,
      },
    )
  })

  it('restores the active products filter', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.selectOptions(getFilter(), 'all')

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(2)
    })

    await interaction.selectOptions(getFilter(), 'active')

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(3)

      expect(mockGetProducts).toHaveBeenLastCalledWith(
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

  it('refreshes the product catalog', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.click(getRefreshButton())

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(2)
    })
  })


  // ========================================
  // PAGINATION
  // ========================================

  it('renders pagination information', async () => {
    renderProducts()

    await waitForProducts()

    expect(
      screen.getByText('Página 1 de 1'),
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        'Mostrando 1 - 3 de 3 productos',
      ),
    ).toBeInTheDocument()
  })

  it('disables pagination when only one page exists', async () => {
    renderProducts()

    await waitForProducts()

    expect(getPreviousPage()).toBeDisabled()
    expect(getNextPage()).toBeDisabled()
  })

  it('navigates to the next page', async () => {
    mockGetProducts
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })
      .mockResolvedValueOnce({
        total: 16,
        offset: 15,
        limit: 15,
        items: [newProduct],
      })

    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.click(getNextPage())

    await screen.findByText(newProduct.name)

    expect(mockGetProducts).toHaveBeenLastCalledWith(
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

    expect(getNextPage()).toBeDisabled()
    expect(getPreviousPage()).toBeEnabled()
  })

  it('navigates back to the previous page', async () => {
    mockGetProducts
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })
      .mockResolvedValueOnce({
        total: 16,
        offset: 15,
        limit: 15,
        items: [newProduct],
      })
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })

    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.click(getNextPage())
    await screen.findByText(newProduct.name)

    await interaction.click(getPreviousPage())
    await waitForProducts()

    expect(
      screen.getByText('Página 1 de 2'),
    ).toBeInTheDocument()
  })

  it('resets pagination when searching', async () => {
    mockGetProducts
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })
      .mockResolvedValueOnce({
        total: 16,
        offset: 15,
        limit: 15,
        items: [newProduct],
      })
      .mockResolvedValueOnce(defaultList)

    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.click(getNextPage())
    await screen.findByText(newProduct.name)

    await interaction.type(getSearch(), 'Motor')

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenLastCalledWith(
        TOKEN,
        {
          offset: 0,
          limit: 15,
          search: 'Motor',
          active_only: true,
        },
      )
    })
  })

  it('corrects pagination when the current page no longer exists', async () => {
    mockGetProducts
      .mockResolvedValueOnce({
        ...defaultList,
        total: 16,
      })
      .mockResolvedValueOnce({
        total: 3,
        offset: 15,
        limit: 15,
        items: [],
      })
      .mockResolvedValueOnce(defaultList)

    const { interaction } = renderProducts()

    await waitForProducts()

    await interaction.click(getNextPage())

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(3)
    })

    expect(mockGetProducts).toHaveBeenLastCalledWith(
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
  // CREATE PRODUCT
  // ========================================

  it('opens the creation dialog', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    expect(dialog).toBeInTheDocument()

    expect(
      within(dialog).getByText(
        'Completá los datos del producto',
      ),
    ).toBeInTheDocument()
  })

  it('initializes the creation form', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    expect(getName(dialog)).toHaveValue('')
    expect(getDescription(dialog)).toHaveValue('')
    expect(getPrice(dialog)).toHaveValue('')
    expect(getStock(dialog)).toHaveValue(0)
  })

  it('requires a product name and price', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    expect(getName(dialog)).toBeRequired()
    expect(getPrice(dialog)).toBeRequired()

    await interaction.click(getSaveButton(dialog))

    expect(mockCreateProduct).not.toHaveBeenCalled()
  })

  it('allows administrators to enter initial stock', async () => {
    const { interaction } = renderProducts(true)

    const dialog = await openCreate(interaction)

    expect(getStock(dialog)).toBeEnabled()
    expect(getStock(dialog)).toBeRequired()

    expect(
      within(dialog).getByText(
        /El stock inicial generará un movimiento/,
      ),
    ).toBeInTheDocument()
  })

  it('disables initial stock for regular users', async () => {
    const { interaction } = renderProducts(false)

    const dialog = await openCreate(interaction)

    expect(getStock(dialog)).toBeDisabled()
    expect(getStock(dialog)).not.toBeRequired()

    expect(
      within(dialog).getByText(
        /Solo los administradores pueden registrar/,
      ),
    ).toBeInTheDocument()
  })

  it('cancels product creation', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    await interaction.click(getCancelButton(dialog))

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

    expect(mockCreateProduct).not.toHaveBeenCalled()
  })

  it('closes the form using the close button', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    await interaction.click(
      within(dialog).getByRole('button', {
        name: 'Cerrar formulario',
      }),
    )

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()
  })

  it('creates a product with complete information', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog)

    await interaction.click(getSaveButton(dialog))

    await waitFor(() => {
      expect(mockCreateProduct).toHaveBeenCalledWith(
        TOKEN,
        {
          name: 'Hydraulic Filter',
          description: 'Filtro hidráulico industrial',
          price: '125000.50',
          stock: 20,
        },
      )
    })

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'Producto registrado correctamente.',
    )

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(2)
    })
  })

  it('trims product name and description', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog, {
      name: '  Hydraulic Filter  ',
      description: '  Industrial filter  ',
    })

    submitForm(dialog)

    await waitFor(() => {
      expect(mockCreateProduct).toHaveBeenCalledWith(
        TOKEN,
        {
          name: 'Hydraulic Filter',
          description: 'Industrial filter',
          price: '125000.50',
          stock: 20,
        },
      )
    })

    await screen.findByRole('status')
  })

  it('converts an empty description to null', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog, { description: '   ' })

    submitForm(dialog)

    await waitFor(() => {
      expect(mockCreateProduct).toHaveBeenCalledWith(
        TOKEN,
        {
          name: 'Hydraulic Filter',
          description: null,
          price: '125000.50',
          stock: 20,
        },
      )
    })

    await screen.findByRole('status')
  })

  it('creates products with zero stock for regular users', async () => {
    const { interaction } = renderProducts(false)

    const dialog = await openCreate(interaction)

    fillForm(dialog)

    submitForm(dialog)

    await waitFor(() => {
      expect(mockCreateProduct).toHaveBeenCalledWith(
        TOKEN,
        {
          name: 'Hydraulic Filter',
          description: 'Filtro hidráulico industrial',
          price: '125000.50',
          stock: 0,
        },
      )
    })

    await screen.findByRole('status')
  })

  it('rejects names shorter than two characters', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog, { name: 'A' })

    submitForm(dialog)

    expect(
      within(dialog).getByRole('alert'),
    ).toBeInTheDocument()

    expect(mockCreateProduct).not.toHaveBeenCalled()
  })

  it('rejects names containing only whitespace', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog, { name: '   ' })

    submitForm(dialog)

    expect(
      within(dialog).getByRole('alert'),
    ).toBeInTheDocument()

    expect(mockCreateProduct).not.toHaveBeenCalled()
  })


  // ========================================
  // PRICE VALIDATION
  // ========================================

  it.each([
    ['125000', '125000.00'],
    ['125.000', '125000.00'],
    ['125.000,50', '125000.50'],
    ['125000,5', '125000.50'],
    ['1.250.000,99', '1250000.99'],
    [' 125.000,50 ', '125000.50'],
    ['125 000,50', '125000.50'],
    ['0', '0.00'],
    ['0,01', '0.01'],
    ['9.999.999.999,99', '9999999999.99'],
  ])(
    'normalizes price %s to %s',
    async (input, expected) => {
      const { interaction } = renderProducts()

      const dialog = await openCreate(interaction)

      fillForm(dialog, { price: input })

      submitForm(dialog)

      await waitFor(() => {
        expect(mockCreateProduct).toHaveBeenCalledWith(
          TOKEN,
          {
            name: 'Hydraulic Filter',
            description: 'Filtro hidráulico industrial',
            price: expected,
            stock: 20,
          },
        )
      })

      await screen.findByRole('status')
    },
  )

  it.each([
    '',
    ' ',
    '-100',
    'abc',
    '12.34',
    '125,123',
    '1,000.50',
    '1e5',
    'NaN',
    'Infinity',
    '10.000.000.000,00',
    '100,',
    ',50',
    '1.25.000',
  ])(
    'rejects invalid price "%s"',
    async (price) => {
      const { interaction } = renderProducts()

      const dialog = await openCreate(interaction)

      fillForm(dialog, { price })

      submitForm(dialog)

      expect(
        within(dialog).getByRole('alert'),
      ).toBeInTheDocument()

      expect(mockCreateProduct).not.toHaveBeenCalled()
    },
  )

  it('formats a valid price when the input loses focus', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    fireEvent.change(getPrice(dialog), {
      target: { value: '125000,5' },
    })

    fireEvent.blur(getPrice(dialog))

    expect(getPrice(dialog)).toHaveValue('125.000,50')
  })

  it('preserves an invalid price when the input loses focus', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    fireEvent.change(getPrice(dialog), {
      target: { value: 'invalid' },
    })

    fireEvent.blur(getPrice(dialog))

    expect(getPrice(dialog)).toHaveValue('invalid')
  })


  // ========================================
  // STOCK VALIDATION
  // ========================================

  it.each([
    '',
    '-1',
    '1.5',
    '2147483648',
  ])(
    'rejects invalid initial stock "%s"',
    async (stock) => {
      const { interaction } = renderProducts()

      const dialog = await openCreate(interaction)

      fillForm(dialog, { stock })

      submitForm(dialog)

      expect(
        within(dialog).getByRole('alert'),
      ).toHaveTextContent(
        'El stock debe ser un número entero válido, mayor o igual a cero.',
      )

      expect(mockCreateProduct).not.toHaveBeenCalled()
    },
  )

  it.each([
    ['0', 0],
    ['1', 1],
    ['2147483647', 2147483647],
  ])(
    'accepts valid initial stock %s',
    async (stock, expected) => {
      const { interaction } = renderProducts()

      const dialog = await openCreate(interaction)

      fillForm(dialog, { stock })

      submitForm(dialog)

      await waitFor(() => {
        expect(mockCreateProduct).toHaveBeenCalledWith(
          TOKEN,
          {
            name: 'Hydraulic Filter',
            description: 'Filtro hidráulico industrial',
            price: '125000.50',
            stock: expected,
          },
        )
      })

      await screen.findByRole('status')
    },
  )

  it('renders the stock input constraints', async () => {
    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    expect(getStock(dialog)).toHaveAttribute('min', '0')

    expect(getStock(dialog)).toHaveAttribute(
      'max',
      '2147483647',
    )

    expect(getStock(dialog)).toHaveAttribute('step', '1')
  })


  // ========================================
  // SAVE STATES
  // ========================================

  it('disables form actions while saving', async () => {
    const request = createDeferred<Product>()

    mockCreateProduct.mockReturnValueOnce(request.promise)

    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog)

    submitForm(dialog)

    expect(
      within(dialog).getByRole('button', {
        name: 'Guardando...',
      }),
    ).toBeDisabled()

    expect(getCancelButton(dialog)).toBeDisabled()

    expect(
      within(dialog).getByRole('button', {
        name: 'Cerrar formulario',
      }),
    ).toBeDisabled()

    await act(async () => {
      request.resolve(newProduct)
    })

    await screen.findByRole('status')
  })

  it('prevents duplicate submissions while saving', async () => {
    const request = createDeferred<Product>()

    mockCreateProduct.mockReturnValueOnce(request.promise)

    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog)

    submitForm(dialog)
    submitForm(dialog)

    expect(mockCreateProduct).toHaveBeenCalledTimes(1)

    await act(async () => {
      request.resolve(newProduct)
    })

    await screen.findByRole('status')
  })

  it('keeps the form open when creation fails', async () => {
    mockCreateProduct.mockRejectedValueOnce(
      createHttpError(500, 'Database unavailable'),
    )

    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog)
    submitForm(dialog)

    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent('Database unavailable')

    expect(dialog).toBeInTheDocument()
    expect(getSaveButton(dialog)).toBeEnabled()
  })

  it('clears previous form errors when reopening', async () => {
    mockCreateProduct.mockRejectedValueOnce(
      new Error('Request failed'),
    )

    const { interaction } = renderProducts()

    const dialog = await openCreate(interaction)

    fillForm(dialog)
    submitForm(dialog)

    await within(dialog).findByRole('alert')

    await interaction.click(getCancelButton(dialog))

    const reopened = await openCreate(interaction)

    expect(
      within(reopened).queryByRole('alert'),
    ).not.toBeInTheDocument()

    expect(getName(reopened)).toHaveValue('')
  })


  // ========================================
  // EDIT PRODUCT
  // ========================================

  it('opens the edit dialog with existing values', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openEdit(interaction)

    expect(getName(dialog)).toHaveValue(motor.name)

    expect(getDescription(dialog)).toHaveValue(
      motor.description,
    )

    expect(getPrice(dialog)).toHaveValue('4.500.000,50')
    expect(getStock(dialog)).toHaveValue(10)
  })

  it('converts null descriptions to empty values', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openEdit(interaction, pump)

    expect(getDescription(dialog)).toHaveValue('')
  })

  it('prevents direct stock editing', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openEdit(interaction)

    expect(getStock(dialog)).toBeDisabled()

    expect(
      within(dialog).getByText(
        /El stock se modifica únicamente mediante/,
      ),
    ).toBeInTheDocument()
  })

  it('updates product information without sending stock', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openEdit(interaction)

    fillForm(dialog, {
      name: 'Updated Motor',
      description: 'Updated description',
      price: '5.000.000,00',
    })

    submitForm(dialog)

    await waitFor(() => {
      expect(mockUpdateProduct).toHaveBeenCalledWith(
        TOKEN,
        motor.id,
        {
          name: 'Updated Motor',
          description: 'Updated description',
          price: '5000000.00',
        },
      )
    })

    expect(mockCreateProduct).not.toHaveBeenCalled()

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'Producto actualizado correctamente.',
    )

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()
  })

  it('allows regular users to update products without stock', async () => {
    const { interaction } = renderProducts(false)

    await waitForProducts()

    const dialog = await openEdit(interaction)

    expect(getStock(dialog)).toBeDisabled()

    submitForm(dialog)

    await waitFor(() => {
      expect(mockUpdateProduct).toHaveBeenCalledWith(
        TOKEN,
        motor.id,
        {
          name: motor.name,
          description: motor.description,
          price: motor.price,
        },
      )
    })

    await screen.findByRole('status')
  })

  it('cancels editing without saving', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openEdit(interaction)

    fillForm(dialog)

    await interaction.click(getCancelButton(dialog))

    expect(mockUpdateProduct).not.toHaveBeenCalled()

    expect(
      screen.queryByRole('dialog'),
    ).not.toBeInTheDocument()
  })

  it('handles errors when updating a product', async () => {
    mockUpdateProduct.mockRejectedValueOnce(
      createHttpError(404),
    )

    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openEdit(interaction)

    submitForm(dialog)

    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent(
      'El producto no fue encontrado.',
    )

    expect(dialog).toBeInTheDocument()
  })


  // ========================================
  // DEACTIVATE PRODUCT
  // ========================================

  it('opens the deactivation confirmation', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openDelete(interaction)

    expect(
      within(dialog).getByText(pump.name),
    ).toBeInTheDocument()

    expect(dialog).toHaveTextContent(
      'conservará su historial',
    )
  })

  it('cancels product deactivation', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openDelete(interaction)

    await interaction.click(getCancelButton(dialog))

    expect(
      screen.queryByRole('alertdialog'),
    ).not.toBeInTheDocument()

    expect(mockDeleteProduct).not.toHaveBeenCalled()
  })

  it('deactivates a product after confirmation', async () => {
    mockGetProducts
      .mockResolvedValueOnce(defaultList)
      .mockResolvedValueOnce({
        ...defaultList,
        total: 2,
        items: [motor, bearing],
      })

    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openDelete(interaction)

    await interaction.click(getDeleteButton(dialog))

    await waitFor(() => {
      expect(mockDeleteProduct).toHaveBeenCalledWith(
        TOKEN,
        pump.id,
      )
    })

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent(
      'Producto desactivado correctamente.',
    )

    expect(
      screen.queryByRole('alertdialog'),
    ).not.toBeInTheDocument()

    await waitFor(() => {
      expect(
        screen.queryByText(pump.name),
      ).not.toBeInTheDocument()
    })
  })

  it('disables confirmation actions during deactivation', async () => {
    const request = createDeferred<void>()

    mockDeleteProduct.mockReturnValueOnce(request.promise)

    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openDelete(interaction)

    await interaction.click(getDeleteButton(dialog))

    expect(getDeleteButton(dialog)).toBeDisabled()
    expect(getCancelButton(dialog)).toBeDisabled()

    await act(async () => {
      request.resolve(undefined)
    })

    await screen.findByRole('status')
  })

  it('handles stock conflict during deactivation', async () => {
    mockDeleteProduct.mockRejectedValueOnce(
      createHttpError(
        409,
        'Cannot deactivate a product with available stock',
      ),
    )

    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openDelete(interaction)

    await interaction.click(getDeleteButton(dialog))

    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent(
      'No se puede desactivar un producto que tiene stock disponible.',
    )

    expect(dialog).toBeInTheDocument()
  })

  it('handles confirmed order conflicts during deactivation', async () => {
    mockDeleteProduct.mockRejectedValueOnce(
      createHttpError(
        409,
        'Cannot deactivate a product with confirmed orders',
      ),
    )

    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openDelete(interaction)

    await interaction.click(getDeleteButton(dialog))

    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent(
      'El producto está vinculado a pedidos confirmados.',
    )
  })

  it('handles deactivation permission errors', async () => {
    mockDeleteProduct.mockRejectedValueOnce(
      createHttpError(403),
    )

    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openDelete(interaction)

    await interaction.click(getDeleteButton(dialog))

    expect(
      await within(dialog).findByRole('alert'),
    ).toHaveTextContent(
      'No tenés permisos para realizar esta operación.',
    )

    expect(getDeleteButton(dialog)).toBeEnabled()
  })


  // ========================================
  // HTTP ERROR HANDLING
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
      'El producto no fue encontrado.',
    ],
    [
      422,
      'Revisá los datos ingresados.',
    ],
    [
      409,
      'La operación no es compatible con el estado actual del producto.',
    ],
  ] as const)(
    'handles HTTP error %s',
    async (status, message) => {
      mockGetProducts.mockRejectedValueOnce(
        createHttpError(status),
      )

      renderProducts()

      expect(
        await screen.findByRole('alert'),
      ).toHaveTextContent(message)

      expect(
        screen.getByText(
          'No se pudo cargar el catálogo.',
        ),
      ).toBeInTheDocument()
    },
  )

  it('renders custom backend error messages', async () => {
    mockGetProducts.mockRejectedValueOnce(
      createHttpError(500, 'Database unavailable'),
    )

    renderProducts()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('Database unavailable')
  })

  it('handles non-string backend errors', async () => {
    mockGetProducts.mockRejectedValueOnce(
      createHttpError(500, { message: 'Error' }),
    )

    renderProducts()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No se pudo completar la operación.',
    )
  })

  it('handles network errors', async () => {
    mockGetProducts.mockRejectedValueOnce(
      new AxiosError('Network Error', 'ERR_NETWORK'),
    )

    renderProducts()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No se pudo completar la operación.',
    )
  })

  it('handles unexpected errors', async () => {
    mockGetProducts.mockRejectedValueOnce(
      new Error('Unexpected error'),
    )

    renderProducts()

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent(
      'No se pudo completar la operación.',
    )
  })

  it('shows placeholder metrics after a failed request', async () => {
    mockGetProducts.mockRejectedValueOnce(
      new Error('Request failed'),
    )

    renderProducts()

    await screen.findByRole('alert')

    expect(
      within(getMetric('Productos encontrados'))
        .getByText('—'),
    ).toBeInTheDocument()
  })

  it('recovers after refreshing a failed request', async () => {
    mockGetProducts
      .mockRejectedValueOnce(new Error('Request failed'))
      .mockResolvedValueOnce(defaultList)

    const { interaction } = renderProducts()

    await screen.findByRole('alert')

    await interaction.click(getRefreshButton())

    await waitForProducts()

    expect(
      screen.queryByRole('alert'),
    ).not.toBeInTheDocument()
  })


  // ========================================
  // ASYNCHRONOUS REQUEST SAFETY
  // ========================================

  it('reloads products when the token changes', async () => {
    const { rerender } = renderProducts()

    await waitForProducts()

    rerender(
      <ProductsPage
        token="new-token"
        isAdmin={true}
      />,
    )

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenLastCalledWith(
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
    const oldRequest = createDeferred<ProductList>()

    mockGetProducts
      .mockReturnValueOnce(oldRequest.promise)
      .mockResolvedValueOnce({
        total: 1,
        offset: 0,
        limit: 15,
        items: [newProduct],
      })

    const { rerender } = renderProducts()

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(1)
    })

    rerender(
      <ProductsPage
        token="new-token"
        isAdmin={true}
      />,
    )

    await screen.findByText(newProduct.name)

    await act(async () => {
      oldRequest.resolve(defaultList)
    })

    expect(
      screen.getByText(newProduct.name),
    ).toBeInTheDocument()

    expect(
      screen.queryByText(motor.name),
    ).not.toBeInTheDocument()
  })

  it('ignores outdated failed requests', async () => {
    const oldRequest = createDeferred<ProductList>()

    mockGetProducts
      .mockReturnValueOnce(oldRequest.promise)
      .mockResolvedValueOnce(defaultList)

    const { rerender } = renderProducts()

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(1)
    })

    rerender(
      <ProductsPage
        token="new-token"
        isAdmin={true}
      />,
    )

    await waitForProducts()

    await act(async () => {
      oldRequest.reject(new Error('Outdated request'))
    })

    expect(
      screen.queryByRole('alert'),
    ).not.toBeInTheDocument()

    expect(
      screen.getByText(motor.name),
    ).toBeInTheDocument()
  })

  it('ignores successful responses after unmounting', async () => {
    const request = createDeferred<ProductList>()

    mockGetProducts.mockReturnValueOnce(request.promise)

    const { unmount, container } = renderProducts()

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(1)
    })

    unmount()

    await act(async () => {
      request.resolve(defaultList)
    })

    expect(container).toBeEmptyDOMElement()
  })

  it('ignores failed responses after unmounting', async () => {
    const request = createDeferred<ProductList>()

    mockGetProducts.mockReturnValueOnce(request.promise)

    const { unmount, container } = renderProducts()

    await waitFor(() => {
      expect(mockGetProducts).toHaveBeenCalledTimes(1)
    })

    unmount()

    await act(async () => {
      request.reject(new Error('Request cancelled'))
    })

    expect(container).toBeEmptyDOMElement()
  })

  it('cancels pending requests when unmounted before debounce', async () => {
    vi.useFakeTimers()

    try {
      const { unmount } = renderProducts()

      unmount()

      await act(async () => {
        await vi.advanceTimersByTimeAsync(300)
      })

      expect(mockGetProducts).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })


  // ========================================
  // SUCCESS NOTIFICATIONS
  // ========================================

  it('automatically clears the success notification', async () => {
    const { interaction } = renderProducts()

    await waitForProducts()

    const dialog = await openCreate(interaction)

    vi.useFakeTimers()

    try {
      fillForm(dialog)

      await act(async () => {
        submitForm(dialog)
      })

      expect(
        screen.getByRole('status'),
      ).toHaveTextContent(
        'Producto registrado correctamente.',
      )

      await act(async () => {
        await vi.advanceTimersByTimeAsync(4001)
      })

      expect(
        screen.queryByRole('status'),
      ).not.toBeInTheDocument()

    } finally {
      vi.useRealTimers()
    }
  })

})
