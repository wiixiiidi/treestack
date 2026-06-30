import { describe, it, expect } from 'vitest'
import CustomTreeCanvas from '../src/canvas/CustomTreeCanvas.js'

type LevelHeight = Record<string, { maxBottom: number; minTop: number }>

function createMockCanvas(): InstanceType<typeof CustomTreeCanvas> {
  return {} as InstanceType<typeof CustomTreeCanvas>
}

function addOffsetBetweenTrees(
  pre: LevelHeight,
  next: LevelHeight,
) {
  const canvas = createMockCanvas()
  return CustomTreeCanvas.prototype._addOffsetBetweenTrees.call(canvas, pre, next)
}

describe('_addOffsetBetweenTrees', () => {
  it('returns Number.MIN_SAFE_INTEGER when both are empty', () => {
    const result = addOffsetBetweenTrees({}, {})
    expect(result).toBe(Number.MIN_SAFE_INTEGER)
  })

  it('returns Number.MIN_SAFE_INTEGER when no overlapping keys', () => {
    const pre: LevelHeight = { '100': { maxBottom: 200, minTop: 100 } }
    const next: LevelHeight = { '300': { maxBottom: 400, minTop: 300 } }
    const result = addOffsetBetweenTrees(pre, next)
    expect(result).toBe(Number.MIN_SAFE_INTEGER)
  })

  it('computes offset for single overlapping level', () => {
    const pre: LevelHeight = { '100': { maxBottom: 200, minTop: 100 } }
    const next: LevelHeight = { '100': { maxBottom: 350, minTop: 250 } }
    const result = addOffsetBetweenTrees(pre, next)
    expect(result).toBe(50)
  })

  it('takes max offset across multiple overlapping levels', () => {
    const pre: LevelHeight = {
      '100': { maxBottom: 200, minTop: 100 },
      '200': { maxBottom: 400, minTop: 300 },
    }
    const next: LevelHeight = {
      '100': { maxBottom: 350, minTop: 250 },
      '200': { maxBottom: 400, minTop: 300 },
    }
    const result = addOffsetBetweenTrees(pre, next)
    expect(result).toBe(100)
  })

  it('handles pre tree being shorter (fewer keys)', () => {
    const pre: LevelHeight = { '100': { maxBottom: 200, minTop: 100 } }
    const next: LevelHeight = {
      '100': { maxBottom: 350, minTop: 250 },
      '300': { maxBottom: 500, minTop: 400 },
    }
    const result = addOffsetBetweenTrees(pre, next)
    expect(result).toBe(50)
  })

  it('handles next tree being shorter (fewer keys)', () => {
    const pre: LevelHeight = {
      '100': { maxBottom: 200, minTop: 100 },
      '300': { maxBottom: 500, minTop: 400 },
    }
    const next: LevelHeight = { '100': { maxBottom: 350, minTop: 250 } }
    const result = addOffsetBetweenTrees(pre, next)
    expect(result).toBe(50)
  })
})
