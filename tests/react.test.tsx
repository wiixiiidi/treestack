import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { MultiTreeCanvas } from '../src/react/MultiTreeCanvas'

describe('MultiTreeCanvas', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders a div with default minHeight', () => {
    const { container } = render(
      <MultiTreeCanvas options={{}} />,
    )
    const div = container.firstElementChild as HTMLElement
    expect(div).not.toBeNull()
    expect(div!.tagName).toBe('DIV')
    expect(div!.style.minHeight).toBe('400px')
  })

  it('applies custom className', () => {
    const { container } = render(
      <MultiTreeCanvas options={{}} className="my-canvas" />,
    )
    expect(container.firstElementChild!.className).toContain('my-canvas')
  })

  it('applies custom style overrides', () => {
    const { container } = render(
      <MultiTreeCanvas options={{}} style={{ height: 800 }} />,
    )
    const div = container.firstElementChild as HTMLElement
    expect(div!.style.height).toBe('800px')
  })

  it('exposes canvas via ref after mount', () => {
    const ref = { current: null as any }
    render(
      <MultiTreeCanvas options={{}} ref={ref} />,
    )
    expect(ref.current).not.toBeNull()
    expect(typeof ref.current.getCanvas).toBe('function')
  })

  it('cleans up on unmount without errors', () => {
    const { unmount } = render(
      <MultiTreeCanvas options={{}} />,
    )
    expect(() => unmount()).not.toThrow()
  })
})
