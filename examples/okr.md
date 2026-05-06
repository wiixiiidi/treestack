# 场景示例：OKR 式数据（可选阅读）

本包是**通用**多根树画布，不依赖 OKR。若你的产品里节点内容已有「目标 / 关键结果」等模型，只需：

1. 自己定义 `content` 形状（标题、虚拟高度等）。
2. 指定 `expansionField` 与数据里表示「某节点详情是否展开」的字段**同名**。

下面演示：业务里习惯用 `expandKr` 表示「关键结果区块是否展开」，与默认的 `detailExpanded` 区分开。

```ts
import { TreeCanvas, TreeNode } from 'treestack'

const canvas = new TreeCanvas({
  root: document.getElementById('root'),
  expansionField: 'expandKr', // 与业务 content 字段一致
  compareNodeContent: (a: any, b: any) =>
    String(a?.title ?? '').localeCompare(String(b?.title ?? ''), undefined, { numeric: true }),
  layout: {
    type: 'compactBox',
    options: {
      direction: 'H',
      getId: (d: any) => d.id,
      getSide: (d: any) => d.data?.side ?? 'left',
      getHeight: (d: any) => {
        const c = d?.data?.content
        const fold = c?.virtualHeight?.fold ?? 100
        const expand = c?.virtualHeight?.expand ?? 140
        return c?.expandKr ? expand : fold
      },
      getWidth: () => 400,
      getHGap: () => 64,
      getVGap: () => 8,
      getSubTreeSep: (d: any) => (d.children?.length ? 5 : 0),
    },
  },
  moveable: true,
})

// 示例数据：根节点 + 一条「关键结果」子节点（命名仅作业务说明）
const data = {
  nodes: [
    {
      id: 'o-1',
      Class: TreeNode,
      isRoot: true,
      endpoints: [
        { id: 'o-1-left', orientation: [-1, 0] },
        { id: 'o-1-right', orientation: [1, 0] },
      ],
      content: {
        nodeId: 'o-1',
        title: '目标示例',
        virtualHeight: { fold: 108, expand: 160 },
        expandKr: false,
      },
      children: [
        {
          id: 'kr-1',
          Class: TreeNode,
          side: 'right',
          parent: 'o-1',
          endpoints: [
            { id: 'kr-1-left', orientation: [-1, 0] },
            { id: 'kr-1-right', orientation: [1, 0] },
          ],
          content: {
            nodeId: 'kr-1',
            title: '关键结果示例',
            virtualHeight: { fold: 96, expand: 120 },
            expandKr: false,
          },
        },
      ],
    },
  ],
  edges: [
    {
      id: 'o-1-kr-1',
      source: 'o-1-right',
      target: 'kr-1-left',
      sourceNode: 'o-1',
      targetNode: 'kr-1',
      type: 'endpoint',
    },
  ],
}

canvas.draw(data)
```

`redraw(null, { expandNode: { id: 'kr-1', expandKr: true } })` 时，库会按 `expansionField: 'expandKr'` 合并展开状态并重新布局。

---

更通用的默认写法见仓库根目录 [README.md](../README.md)（默认 `detailExpanded`，无需 OKR 字段名）。
