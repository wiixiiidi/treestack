# treestack

基于 [butterfly-dag](https://github.com/alibaba/butterfly) 的 `TreeCanvas`：**多根树**横向 `compactBox` 布局、可选 **自定义 Minimap**、可配置节点排序与「详情是否展开」状态字段。适用于任意需要多棵左右展开树形画布的场景。

窗口级鼠标拖拽、连线、组拖拽等与上游 `TreeCanvas._attachMouseDownEvent` 行为一致的逻辑在 [`src/canvas/mouseAttach.js`](src/canvas/mouseAttach.js) 的 **`attachMouseDownEvent`** 中；`CustomTreeCanvas` 内仅 `attachMouseDownEvent.call(this)`。

## 与 [butterfly-dag](https://github.com/alibaba/butterfly)的关系、差异与优势

[butterfly-dag](https://www.npmjs.com/package/butterfly-dag)（原 Butterfly 的 Canvas 能力）提供通用 DAG/树画布、节点边、缩放拖拽与基于 [@antv/hierarchy](https://github.com/antvis/hierarchy) 的 `compactBox` 等布局。**本包不替代其渲染与事件内核**，而是在其 `TreeCanvas` 之上做 **场景化扩展**，便于在同一视图中并排展示多棵有根树并控制细节展开对布局的影响。

### 主要差异（相对上游 `TreeCanvas` 的默认能力）

| 方面 | 上游常见用法 | treestack |
|------|----------------|-----------|
| 根节点 | 单根树或需自行拼多实例 | **多根树**自动横向排列，根区域可纵向居中（`_centerRoots`），并支持根区间垂直偏移（`centerRootsOffsetTop`） |
| 多树间距 | 无内置「树与树」层高压缝 | 按每层 **最大高度** 计算相邻树之间的垂直偏移（`_addOffsetBetweenTrees` 等），减少树与树重叠 |
| 节点高度 | 布局期高度多由配置固定 | 支持 **`expansionField`** + `virtualHeight.fold / expand`，在「折叠/展开详情」时参与层高计算与 **重绘/重排** |
| 同层顺序 | 依赖数据顺序 | 可选 **`compareNodeContent`** 对兄弟节点排序，便于统一展示规则 |
| 小地图 | 使用上游 Minimap 行为 | 集成 **`CustomMinimap`**，与多树画布坐标范围对齐（可按需替换或关闭） |
| 依赖形态 | 常与 `lodash` 全量配合 | 画布侧使用 **`lodash-es`** 显式按需引用，利于现代打包器 **tree-shaking** |
| 工程化 | JS 为主 | 提供 **TypeScript 类型**（扩展选项、React 组件 props）与 **`MultiTreeCanvas`** 封装 |

### 优势（何时选 treestack）

- **对齐/对照类 UI**：需要在同一画布上左右（或多列）展示多棵结构树，且树之间纵向要 **自动错开**，而不是手动算坐标。
- **可变高节点**：节点因「详情展开」变高时，希望布局与 minimap **跟数据状态一致**，而不是写死高度。
- **可维护的鼠标逻辑**：与 `TreeCanvas` 一致的窗口级拖拽等行为集中在 `attachMouseDownEvent`，主类以组合方式接入，diff 上游时边界更清晰。
- **渐进采用**：仍使用 `butterfly-dag` 的 `Canvas` / `Node` / `Edge` 等导出；仅在需要上述能力时引入本包。

### 取舍说明

- 能力聚焦在 **树 + compactBox 系多根场景**；复杂通用 DAG 编辑仍以 **butterfly-dag** 为主。
- 行为与上游 **强绑定**：升级 `butterfly-dag` 大版本时建议回归拖拽、布局与小地图。
- `_handleTreeNodes` 会以 `pop()` 方式消费传入的节点数组（与上游行为一致），因此**多次传入同一数组引用会导致第二次调用时数据为空**。React 封装已通过 `cloneDeep` 规避；直接调用 API 时请注意拷贝。

## 安装

```bash
npm install treestack butterfly-dag @antv/hierarchy jquery lodash-es
# butterfly-dag peer 还声明了 lodash；若打包器解析 CJS 有问题可一并安装 lodash
```

样式：

```ts
import 'butterfly-dag/dist/index.css'
```

本包入口 `src/index.ts` 已包含上述 CSS 的 side-effect 导入；若由应用统一控制样式，可自行调整构建与导入方式。

## 扩展选项（构造函数）

在传给 `TreeCanvas` / `CustomTreeCanvas` 的 options 上额外支持：

| 字段 | 说明 |
|------|------|
| `compareNodeContent` | `(a, b) => number`，节点内容排序，默认不排序 |
| `centerRootsOffsetTop` | 多树布局后根区域纵向偏移，默认 `180` |
| `expansionField` | `options.content` 上表示「详情/子块展开」的布尔字段名，默认 **`detailExpanded`** |
| `rootBoxWidth` | `_centerRoots` 估算用宽度，默认 `400` |

## 场景示例（可选）

若数据模型里已使用其它字段名（例如历史代码里的业务布尔位），可把 `expansionField` 设为该字段名。仓库内 **[examples/okr.md](examples/okr.md)** 仅作文档示例，演示一种常见命名方式，**不属于**库的默认约定。

## React 封装

```tsx
import { MultiTreeCanvas } from 'treestack'

export function Demo() {
  return (
    <MultiTreeCanvas
      options={{ moveable: true, layout: { type: 'compactBox', options: { /* ... */ } } }}
      initialData={{ nodes: [], edges: [] }}
      style={{ height: 600 }}
    />
  )
}
```

## Storybook（开发本仓库）

```bash
git clone <repo-url> treestack
cd treestack
npm install
npm run storybook
```

## 构建

```bash
npm run build
```

产物在 `dist/`（ESM + CJS + `.d.ts`）。

## 许可

MIT。`butterfly-dag` 以原项目许可为准。
