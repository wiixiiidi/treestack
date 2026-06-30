# 修复设计：代码审查问题修复

## 范围

修复 [code review](https://github.com/anomalyco/opencode/issues) 中识别的全部 10 个问题：

- 4 个严重（peer deps、window 泄漏、_addEventListener bug、布局默认值）
- 3 个重要（destroy、测试、_handleTreeNodes 文档）
- 3 个小问题（重复 check、repository 字段、checkJs）

## 修改清单

### 新增文件

**`src/utils.js`** — 公共工具函数
- 导出 `check(v)` — `isNumber(v) ? v : 0`（提取自 `CustomTreeCanvas.js` 和 `CustomMinimap.js`）

**`tests/utils.test.ts`** — `check()`、`scopeCompareEndpoints()` 单元测试

**`tests/offset.test.ts`** — `_addOffsetBetweenTrees` 纯函数测试（构造入参，无 DOM 依赖）

**`tests/react.test.tsx`** — React 组件挂载/销毁测试（`@testing-library/react` + `jsdom`）

### 修改文件

**`package.json`**
- `peerDependencies`: `"lodash"` 改为 `"lodash-es": ">=4.0.0"`
- `peerDependenciesMeta`: 添加 `"lodash"` 为 `optional`
- `dependencies`: 移除 `lodash-es`
- 添加 `repository`、`bugs` 字段
- `devDependencies`: 添加 `vitest`、`@testing-library/react`、`@testing-library/jest-dom`、`jsdom`

**`src/canvas/mouseAttach.js`**
- 将 4 个 window 监听函数引用保存到 `this._windowMouseListeners`
- 导出 `detachMouseDownEvent` 函数用于清理

**`src/canvas/CustomTreeCanvas.js`**
- 构造函数末尾添加 `this._addEventListener()` 调用（修复重写时机 bug）
- 新增 `destroy()` 方法：移除窗口监听、滚轮监听、小地图、调用父类 destroy
- 默认 `_hierarchyLayout` 中 `NODE_SIZE` 改为 `96`，`NODE_WIDTH` 改为 `400`
- 从 `utils.js` 导入 `check`，移除本地定义

**`src/minimap/CustomMinimap.js`**
- 从 `utils.js` 导入 `check`，移除本地定义

**`src/react/MultiTreeCanvas.tsx`**
- 清理逻辑改为调用 `canvas.destroy?.()`

**`tsconfig.json`**
- `checkJs` 改为 `true`

**`README.md`**
- 在「与 butterfly-dag 的关系」章节补充 `_handleTreeNodes` 会破坏性修改数组的说明
