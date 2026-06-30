import { describe, it, expect } from 'vitest'
import { scopeCompareEndpoints } from '../src/canvas/scopeCompare.js'
import { check } from '../src/utils.js'

describe('check()', () => {
  it('returns the number if input is a number', () => {
    expect(check(42)).toBe(42)
    expect(check(0)).toBe(0)
    expect(check(-1)).toBe(-1)
    expect(check(3.14)).toBe(3.14)
  })

  it('returns 0 if input is not a number', () => {
    expect(check(undefined)).toBe(0)
    expect(check(null)).toBe(0)
    expect(check('hello')).toBe(0)
    expect(check({})).toBe(0)
  })
})

describe('scopeCompareEndpoints', () => {
  it('returns true when both scopes are empty (non-strict)', () => {
    expect(scopeCompareEndpoints('', '', false)).toBe(true)
    expect(scopeCompareEndpoints(undefined, undefined, false)).toBe(true)
  })

  it('returns true when one scope is empty (non-strict)', () => {
    expect(scopeCompareEndpoints('', 'a b', false)).toBe(true)
    expect(scopeCompareEndpoints('x y', '', false)).toBe(true)
  })

  it('returns true when both scopes are empty (strict)', () => {
    expect(scopeCompareEndpoints('', '', true)).toBe(true)
  })

  it('returns false when one scope is empty (strict)', () => {
    expect(scopeCompareEndpoints('a', undefined, true)).toBe(false)
    expect(scopeCompareEndpoints(undefined, 'b', true)).toBe(false)
  })

  it('returns true when scopes share at least one tag', () => {
    expect(scopeCompareEndpoints('a b c', 'c d e', true)).toBe(true)
  })

  it('returns false when scopes have no overlap', () => {
    expect(scopeCompareEndpoints('a b', 'c d', true)).toBe(false)
  })

  it('handles extra whitespace', () => {
    expect(scopeCompareEndpoints('  a   b ', 'b  c', true)).toBe(true)
  })
})
