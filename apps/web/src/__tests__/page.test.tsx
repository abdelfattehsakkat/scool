import { render, screen } from '@testing-library/react'
import HomePage from '../app/page'

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
}))

describe('HomePage', () => {
  it('renders Scool heading', () => {
    render(<HomePage />)
    expect(screen.getByText('Scool')).toBeTruthy()
  })

  it('renders login link', () => {
    render(<HomePage />)
    const loginLink = screen.getByRole('link', { name: /se connecter/i })
    expect(loginLink).toBeTruthy()
    expect(loginLink.getAttribute('href')).toBe('/login')
  })
})
