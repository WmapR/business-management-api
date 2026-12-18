
import { describe, expect, it } from 'vitest'

import {
  render,
  screen,
} from '@testing-library/react'


describe('Testing environment', () => {

  it('renders a React component', () => {

    render(
      <h1>Business Management</h1>
    )

    expect(
      screen.getByRole('heading', {
        name: 'Business Management',
      }),
    ).toBeInTheDocument()

  })


  it('supports session storage', () => {

    sessionStorage.setItem(
      'test_token',
      'example-token',
    )

    expect(
      sessionStorage.getItem('test_token'),
    ).toBe('example-token')

  })


  it('cleans session storage between tests', () => {

    expect(
      sessionStorage.getItem('test_token'),
    ).toBeNull()

  })


  it('supports local storage', () => {

    localStorage.setItem(
      'test_key',
      'test_value',
    )

    expect(
      localStorage.getItem('test_key'),
    ).toBe('test_value')

  })


  it('cleans local storage between tests', () => {

    expect(
      localStorage.getItem('test_key'),
    ).toBeNull()

  })

})

