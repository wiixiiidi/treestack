# Code Review Fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all 10 issues identified in code review — peer dependencies, memory leaks, event timing bug, layout defaults, missing destroy(), tests, and minor polish.

**Architecture:** Extract shared `check()` utility, add `destroy()` lifecycle method, fix `_addEventListener` timing, export `detachMouseDownEvent`, and add vitest-based tests for pure functions.

**Tech Stack:** vitest, @testing-library/react, jsdom, lodash-es

---

### Task 1: Extract shared `check()` utility and update callers

**Files:**
- Create: `src/utils.js`
- Modify: `src/canvas/CustomTreeCanvas.js:1-12, 28-30`
- Modify: `src/minimap/CustomMinimap.js:1-3, 13`

- [ ] **Step 1: Create `src/utils.js`**

```js
import { isNumber } from 'lodash-es'

export function check(v) {
  return isNumber(v) ? v : 0
}
```

- [ ] **Step 2: Update `src/minimap/CustomMinimap.js` — remove local `check`, import from utils**

Replace lines 1-3 and 13:

Old (lines 1-3):
```js
import { Minimap } from 'butterfly-dag'
import { isNumber, min, max, cloneDeep, find, isNil } from 'lodash-es'
```

New:
```js
import { Minimap } from 'butterfly-dag'
import { min, max, cloneDeep, find, isNil } from 'lodash-es'
import { check } from '../utils.js'
```

Remove line 13:
```js
const check = (v) => (isNumber(v) ? v : 0)
```

- [ ] **Step 3: Update `src/canvas/CustomTreeCanvas.js` — remove local `check`, import from utils**

Replace lines 1-12 and 28-30:

Old (lines 1-12):
```js
import {
    assign,
    get,
    cloneDeep,
    isNumber,
    difference,
    differenceBy,
    filter,
    some,
    uniqBy,
} from 'lodash-es'
```

New:
```js
import {
    assign,
    get,
    cloneDeep,
    difference,
    differenceBy,
    filter,
    some,
    uniqBy,
} from 'lodash-es'
import { check } from '../utils.js'
```

Remove lines 28-30:
```js
const check = (v) => {
    return isNumber(v) ? v : 0;
}
```

- [ ] **Step 4: Verify build still works**

Run: `pnpm run build`
Expected: Build succeeds without errors.

- [ ] **Step 5: Commit**

```
git add -A && git commit -m "refactor: extract shared check() utility, remove duplicate definitions"
```

---

### Task 2: Fix mouseAttach.js — expose cleanup for window listeners

**Files:**
- Modify: `src/canvas/mouseAttach.js:9, 1010-1024`

- [ ] **Step 1: Replace `attachMouseDownEvent` to save listener refs and export cleanup**

Replace lines 1008-1024:

Old:
```js
        _clearDraging();
    }

    window.addEventListener('mousedown', mouseDownEvent);
    window.addEventListener('mousemove', mouseMoveEvent);
    window.addEventListener('mouseup', mouseEndEvent);
    window.addEventListener('mouseleave', (e) => {
        let toDom = e.toElement;
        if (!toDom) {
            return;
        }
        let toDomClassName = get(toDom, 'className');
        if (toDomClassName && (typeof toDomClassName === 'string') && toDomClassName.indexOf('butterfly-tooltip') === -1) {
            mouseLeaveEvent();
        }
    });
}
```

New:
```js
        _clearDraging();
    }

    const mouseLeaveWrapper = (e) => {
        let toDom = e.toElement;
        if (!toDom) {
            return;
        }
        let toDomClassName = get(toDom, 'className');
        if (toDomClassName && (typeof toDomClassName === 'string') && toDomClassName.indexOf('butterfly-tooltip') === -1) {
            mouseLeaveEvent();
        }
    };

    window.addEventListener('mousedown', mouseDownEvent);
    window.addEventListener('mousemove', mouseMoveEvent);
    window.addEventListener('mouseup', mouseEndEvent);
    window.addEventListener('mouseleave', mouseLeaveWrapper);

    this._windowMouseListeners = [
        ['mousedown', mouseDownEvent],
        ['mousemove', mouseMoveEvent],
        ['mouseup', mouseEndEvent],
        ['mouseleave', mouseLeaveWrapper],
    ];
}
```

- [ ] **Step 2: Add `detachMouseDownEvent` export at end of file**

Append after the closing `}` of `attachMouseDownEvent`:

```js
export function detachMouseDownEvent() {
    if (!this._windowMouseListeners) {
        return
    }
    this._windowMouseListeners.forEach(([event, handler]) => {
        window.removeEventListener(event, handler)
    })
    this._windowMouseListeners = []
}
```

- [ ] **Step 3: Update `src/index.ts` to export the new function**

After line 8 (`export { scopeCompareEndpoints } from './canvas/scopeCompare.js'`), add:
```ts
export { detachMouseDownEvent } from './canvas/mouseAttach.js'
```

- [ ] **Step 4: Verify build**

Run: `pnpm run build`
Expected: Build succeeds.

- [ ] **Step 5: Commit**

```
git add -A && git commit -m "fix: save window listener refs and export detachMouseDownEvent for cleanup"
```

---

### Task 3: Add `destroy()` to CustomTreeCanvas, fix `_addEventListener` timing

**Files:**
- Modify: `src/canvas/CustomTreeCanvas.js:34-56, 167-201, 397-402`

- [ ] **Step 1: Fix `_addEventListener` timing — add call at end of constructor**

After line 55 (`}` closing `this._expandedAnchor`), before line 56 (`}` closing constructor), insert:

```js
        // 父类构造函数中调用的 _addEventListener 用的是父类版本，
        // 此处重调以确保自定义 InnerEvents 监听器正确注册
        this._addEventListener()
```

- [ ] **Step 2: Fix `_hierarchyLayout` default node dimensions**

Replace lines 168-169:

Old:
```js
        const NODE_SIZE = 16;
        const NODE_WIDTH = 30;
```

New:
```js
        const NODE_SIZE = 96;
        const NODE_WIDTH = 400;
```

- [ ] **Step 3: Save `_moveCanvasWheel` ref in `_mouseEventHandler` for cleanup**

And modify `_mouseEventHandler` (lines 716-733) to save the listener:

Replace lines 716-733:

Old:
```js
    _mouseEventHandler() {
        const moveCanvas = (event) => {
            const { wheelDelta, wheelDeltaX, wheelDeltaY, shiftKey, ctrlKey, metaKey } = event
            // Ctrl/Meta+滚轮由 setZoomConfig 处理；此处若仍 move，会与缩放后 bbox 不一致，安全边界可能把画布整体夹到视口外
            if (ctrlKey || metaKey) {
                return
            }
            let position = this.getOffset()
            if (shiftKey) {
                position = [position[0] + wheelDelta, position[1]]
            } else {
                position = [position[0] + wheelDeltaX, position[1] + wheelDeltaY]
            }
            const safePos = this._getSafeMovePos(position)
            this.move(safePos)
        }
        this.root.addEventListener('wheel', moveCanvas, { passive: true })
    }
```

New:
```js
    _mouseEventHandler() {
        this._moveCanvasWheel = (event) => {
            const { wheelDelta, wheelDeltaX, wheelDeltaY, shiftKey, ctrlKey, metaKey } = event
            if (ctrlKey || metaKey) {
                return
            }
            let position = this.getOffset()
            if (shiftKey) {
                position = [position[0] + wheelDelta, position[1]]
            } else {
                position = [position[0] + wheelDeltaX, position[1] + wheelDeltaY]
            }
            const safePos = this._getSafeMovePos(position)
            this.move(safePos)
        }
        this.root.addEventListener('wheel', this._moveCanvasWheel, { passive: true })
    }
```

- [ ] **Step 4: Add `destroy()` method**

Insert after `_getSafeMovePos` closing `}` (line 919) and before class closing `}` (line 920):

```js
    destroy() {
        // 清理鼠标事件窗口监听
        if (this._windowMouseListeners) {
            this._windowMouseListeners.forEach(([event, handler]) => {
                window.removeEventListener(event, handler)
            })
            this._windowMouseListeners = []
        }
        // 清理 _mouseEventHandler 的 wheel 监听
        if (this._moveCanvasWheel) {
            this.root.removeEventListener('wheel', this._moveCanvasWheel)
            this._moveCanvasWheel = null
        }
        // 清理 setZoomConfig 的 wheel 监听
        if (this._zoomCb) {
            this.root.removeEventListener('wheel', this._zoomCb)
            this._zoomCb = null
        }
        // 清理小地图
        if (this.minimap) {
            this.setCustomMinimap(false)
        }
        // 调用父类 destroy
        if (typeof TreeCanvas.prototype.destroy === 'function') {
            super.destroy()
        }
    }
```

- [ ] **Step 5: Verify build**

Run: `pnpm run build`
Expected: Build succeeds.

- [ ] **Step 6: Commit**

```
git add -A && git commit -m "fix: add destroy() method, fix _addEventListener timing, fix default layout dimensions"
```

---

### Task 4: Fix package.json — peer deps, repository, bugs, dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Replace the entire `package.json` with corrected version**

```json
{
  "name": "treestack",
  "version": "0.1.0",
  "description": "Multi-root bidirectional tree canvas built on butterfly-dag (compactBox + custom minimap)",
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "require": "./dist/index.cjs"
    }
  },
  "files": [
    "dist"
  ],
  "repository": {
    "type": "git",
    "url": "https://github.com/anomalyco/treestack"
  },
  "bugs": {
    "url": "https://github.com/anomalyco/treestack/issues"
  },
  "scripts": {
    "build": "tsup",
    "storybook": "storybook dev -p 6006",
    "build-storybook": "storybook build",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "peerDependencies": {
    "@antv/hierarchy": ">=0.6.0",
    "butterfly-dag": "^4.3.0",
    "jquery": ">=3.0.0",
    "lodash-es": ">=4.0.0",
    "react": ">=18.0.0",
    "react-dom": ">=18.0.0"
  },
  "peerDependenciesMeta": {
    "react": {
      "optional": true
    },
    "react-dom": {
      "optional": true
    },
    "lodash": {
      "optional": true
    }
  },
  "dependencies": {},
  "devDependencies": {
    "@antv/hierarchy": "~0.6.4",
    "@storybook/addon-essentials": "^8.4.7",
    "@storybook/react": "^8.4.7",
    "@storybook/react-vite": "^8.4.7",
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.1.0",
    "@types/jquery": "^3.5.32",
    "@types/lodash-es": "^4.17.12",
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.4",
    "butterfly-dag": "^4.3.26",
    "jquery": "^3.7.1",
    "jsdom": "^25.0.1",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "storybook": "^8.4.7",
    "tsup": "^8.3.5",
    "typescript": "^5.6.3",
    "vite": "^5.4.11",
    "vitest": "^2.1.8"
  }
}
```

- [ ] **Step 2: Install new dev dependencies**

Run: `pnpm install`

- [ ] **Step 3: Create `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
  },
})
```

- [ ] **Step 4: Verify install and config**

Run: `pnpm vitest --version`
Expected: Prints vitest version.

- [ ] **Step 5: Commit**

```
git add -A && git commit -m "fix: update peerDependencies, add repository/bugs, add vitest test infra"
```

---

### Task 5: Enable type checking for JS files

**Files:**
- Modify: `tsconfig.json:12`
- Modify: `tsconfig.json:14`

- [ ] **Step 1: Enable `checkJs` and add `tests` to include**

Change line 12:
```json
    "checkJs": true
```

Change line 14:
```json
  "include": ["src", "stories", ".storybook", "tests"]
```

- [ ] **Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No type errors (or only pre-existing ones from butterfly-dag).

- [ ] **Step 3: Commit**

```
git add -A && git commit -m "chore: enable checkJs, add tests directory to tsconfig include"
```

---

### Task 6: Simplify React cleanup to use `destroy()`

**Files:**
- Modify: `src/react/MultiTreeCanvas.tsx:44-52`

- [ ] **Step 1: Replace manual cleanup with `destroy()` call**

Replace lines 44-52:

Old:
```tsx
      return () => {
        const c = canvas as InstanceType<typeof CustomTreeCanvas> & { destroy?: () => void }
        try {
          c.setCustomMinimap?.(false)
          c.destroy?.()
        } catch {
          /* ignore */
        }
        el.replaceChildren()
        canvasRef.current = null
      }
```

New:
```tsx
      return () => {
        try {
          canvas.destroy()
        } catch {
          /* ignore */
        }
        el.replaceChildren()
        canvasRef.current = null
      }
```

- [ ] **Step 2: Verify build**

Run: `pnpm run build`
Expected: Build succeeds.

- [ ] **Step 3: Commit**

```
git add -A && git commit -m "refactor: use destroy() lifecycle in React cleanup"
```

---

### Task 7: Write unit tests for `check()` and `scopeCompareEndpoints()`

**Files:**
- Create: `tests/utils.test.ts`

- [ ] **Step 1: Create `tests/utils.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { scopeCompareEndpoints } from '../src/canvas/scopeCompare.js'

// check() is in src/utils.js (JS), import directly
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
    expect(check(NaN)).toBe(0)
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
```

- [ ] **Step 2: Run tests**

Run: `pnpm test`
Expected: All 10 tests pass.

- [ ] **Step 3: Commit**

```
git add -A && git commit -m "test: add unit tests for check() and scopeCompareEndpoints()"
```

---

### Task 8: Write unit tests for `_addOffsetBetweenTrees`

**Files:**
- Create: `tests/offset.test.ts`

`_addOffsetBetweenTrees` is a method on `CustomTreeCanvas.prototype` that takes two plain objects and has no `this` references — it's effectively a pure function. Test by binding to a minimal mock instance.

- [ ] **Step 1: Create `tests/offset.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import CustomTreeCanvas from '../src/canvas/CustomTreeCanvas.js'

type LevelHeight = Record<string, { maxBottom: number; minTop: number }>

function createMockCanvas(): InstanceType<typeof CustomTreeCanvas> {
  // @ts-expect-error — minimal mock, parent constructor skipped
  return {} as InstanceType<typeof CustomTreeCanvas>
}

// bind the method to a mock canvas instance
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
    // pre tree: level 100 has maxBottom=200
    // next tree: level 100 has minTop=250
    // offset = |200 - 250| = 50
    const pre: LevelHeight = { '100': { maxBottom: 200, minTop: 100 } }
    const next: LevelHeight = { '100': { maxBottom: 350, minTop: 250 } }
    const result = addOffsetBetweenTrees(pre, next)
    expect(result).toBe(50)
  })

  it('takes max offset across multiple overlapping levels', () => {
    // level 100: |200-250| = 50
    // level 200: |400-300| = 100  ← this one is larger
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
```

- [ ] **Step 2: Run tests**

Run: `pnpm test`
Expected: All 6 tests pass.

- [ ] **Step 3: Commit**

```
git add -A && git commit -m "test: add unit tests for _addOffsetBetweenTrees"
```

---

### Task 9: Write React component tests

**Files:**
- Create: `tests/react.test.tsx`

- [ ] **Step 1: Create `tests/react.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest'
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
```

- [ ] **Step 2: Run tests**

Run: `pnpm test`
Expected: 5 tests pass.

- [ ] **Step 3: Commit**

```
git add -A && git commit -m "test: add React component lifecycle tests"
```

---

### Task 10: Update README with _handleTreeNodes mutation note

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Add a note in the "取舍说明" section**

In README.md, find the "取舍说明" section (around line 30-33). After line 33 (`- 行为与上游 **强绑定**...`), add:

```markdown
- `_handleTreeNodes` 会以 `pop()` 方式消费传入的节点数组（与上游行为一致），因此**多次传入同一数组引用会导致第二次调用时数据为空**。React 封装已通过 `cloneDeep` 规避；直接调用 API 时请注意拷贝。
```

- [ ] **Step 2: Verify README looks correct**

Read the rendered section to ensure it flows naturally.

- [ ] **Step 3: Commit**

```
git add -A && git commit -m "docs: document _handleTreeNodes destructive array mutation"
```

---

### Task 11: Final verification — full build + test

**Files:**
- None (verification only)

- [ ] **Step 1: Run full test suite**

Run: `pnpm test`
Expected: All tests pass.

- [ ] **Step 2: Run full build**

Run: `pnpm run build`
Expected: ESM + CJS + .d.ts produced in `dist/`.

- [ ] **Step 3: Type check**

Run: `npx tsc --noEmit`
Expected: No new type errors.

- [ ] **Step 4: Commit (if any changes)**

```
git add -A && git commit -m "chore: final verification pass"
```
