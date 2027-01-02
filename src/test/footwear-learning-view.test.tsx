// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import FootwearAtlas from '../components/footwear-atlas'

const route = vi.hoisted(() => ({ search: {} as { chapter?: string; lesson?: string; term?: string } }))
vi.mock('@tanstack/react-router', () => ({
  getRouteApi: () => ({ useSearch: () => route.search }),
  Link: ({ children, search }: { children: ReactNode; search: Record<string, unknown> }) =>
    <a href={'?search=' + encodeURIComponent(JSON.stringify(search))}>{children}</a>,
}))
vi.mock('../components/term-export', () => ({ TermExport: () => null }))
vi.mock('../components/selection', () => ({
  useSelection: () => ({ ids: [], only: false, has: () => false, shows: () => true }),
  GroupPick: () => null,
  SelectionBar: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('../components/ui/dialog', () => ({
  Dialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DialogContent: () => null, DialogTitle: () => null, DialogDescription: () => null,
  DialogTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
afterEach(() => { cleanup(); route.search = {} })

describe('footwear learning navigation', () => {
  it('opens a chapter and its starting term without changing the vocabulary', () => {
    route.search = { chapter: 'toes', term: 'shoe:almond-toe' }
    render(<FootwearAtlas />)
    expect(screen.getByRole('heading', { name: 'Toe shapes and openings' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Selected glossary term' })).toBeTruthy()
    const startingTerms = screen.getByRole('navigation', { name: 'Starting terms' })
    expect(startingTerms).toBeTruthy()
    expect(within(startingTerms).getByRole('link', { name: 'Almond toe' })).toBeTruthy()
  })

  it('reveals a comparison and switches the synchronized view', () => {
    route.search = { lesson: 'connector' }
    render(<FootwearAtlas />)
    expect(screen.getByRole('heading', { name: 'Does a narrow strip connect the forefoot band to the ankle band?' })).toBeTruthy()
    const reveal = screen.getByRole('button', { name: 'Reveal difference' })
    expect(reveal.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(reveal)
    expect(screen.getByText(/Right adds a lengthwise strip/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Weaker angle' }))
    expect(screen.getByRole('button', { name: 'Rear', pressed: true })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Study angle' }))
    expect(screen.getByRole('button', { name: 'Top', pressed: true })).toBeTruthy()
  })
})
