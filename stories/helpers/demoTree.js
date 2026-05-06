import { cloneDeep } from 'lodash-es'
import CustomTreeNode from '../../src/nodes/BaseTreeNode.js'

/** 与包默认 expansionField 一致 */
const EXPANSION_FIELD = 'detailExpanded'

function mkNode(id, title, extra = {}) {
  return {
    id,
    Class: CustomTreeNode,
    endpoints: [
      { id: `${id}-left`, orientation: [-1, 0] },
      { id: `${id}-right`, orientation: [1, 0] },
    ],
    content: {
      nodeId: id,
      title,
      virtualHeight: { fold: 96, expand: 140 },
      [EXPANSION_FIELD]: false,
      ...extra,
    },
    title,
  }
}

/** 两棵根树 + 一条边，用于 Storybook（通用命名，不绑定具体业务） */
export function buildTwoRootDemo() {
  const root1 = { ...mkNode('root-a', 'Root A'), isRoot: true }
  const root2 = { ...mkNode('root-b', 'Root B'), isRoot: true }
  const c1 = {
    ...mkNode('child-1', 'Child node1'),
    side: 'right',
    parent: 'root-a',
  }
  root1.children = [c1]
  const edges = [
    {
      id: 'root-a-child-1',
      source: 'root-a-right',
      target: 'child-1-left',
      sourceNode: 'root-a',
      targetNode: 'child-1',
      type: 'endpoint',
    },
  ]
  return { nodes: [root1, root2], edges }
}

/**
 * 父节点到子节点的端点边：右侧子节点连 parent-right → child-left；左侧子节点连 child-right → parent-left
 * @param {string} parentId
 * @param {string} childId
 * @param {'left' | 'right'} side
 */
export function mkEndpointEdge(parentId, childId, side) {
  if (side === 'right') {
    return {
      id: `${parentId}-${childId}`,
      source: `${parentId}-right`,
      target: `${childId}-left`,
      sourceNode: parentId,
      targetNode: childId,
      type: 'endpoint',
    }
  }
  return {
    id: `${childId}-${parentId}`,
    source: `${childId}-right`,
    target: `${parentId}-left`,
    sourceNode: childId,
    targetNode: parentId,
    type: 'endpoint',
  }
}

/** 单根，无子节点，用于演示动态添加左右子树 */
export function buildSingleRootForAddDemo() {
  const root = { ...mkNode('root-hub', '根节点（点击按钮添加左右子节点）'), isRoot: true }
  return { nodes: [root], edges: [] }
}

/** 单根 + 左右各一子节点（静态示例） */
export function buildBilateralChildrenDemo() {
  const root = { ...mkNode('root-bi', '根节点（左右子树）'), isRoot: true }
  const rightChild = {
    ...mkNode('child-r', '右侧子节点'),
    side: 'right',
    parent: 'root-bi',
  }
  const leftChild = {
    ...mkNode('child-l', '左侧子节点'),
    side: 'left',
    parent: 'root-bi',
  }
  root.children = [rightChild, leftChild]
  return {
    nodes: [root],
    edges: [
      mkEndpointEdge('root-bi', 'child-r', 'right'),
      mkEndpointEdge('root-bi', 'child-l', 'left'),
    ],
  }
}

/** 带可展开详情的根节点（用于 redraw + expandNode） */
export function buildExpandDetailDemo() {
  const root = {
    ...mkNode('root-detail', '可展开详情的节点', {
      virtualHeight: { fold: 88, expand: 200 },
      detail:
        '这是详细说明区域。\n\n支持多行文本；点击「展开详情」后画布会按 virtualHeight.expand 重新布局。',
 }),
    isRoot: true,
  }
  return { nodes: [root], edges: [] }
}

/**
 * 在图上新增一个左或右子节点（不可变：返回新对象）
 * @param {{ nodes: unknown[], edges: unknown[] }} graph
 * @param {'left' | 'right'} side
 */
function restoreTreeNodeClass(nodes) {
  for (const node of nodes) {
    node.Class = CustomTreeNode
    if (node.children?.length) {
      restoreTreeNodeClass(node.children)
    }
  }
}

/**
 * 向指定 id 的根节点添加左/右侧子节点（根须在 graph.nodes 顶层）
 * @param {string} rootId
 */
export function addChildToRootById(graph, rootId, side) {
  const roots = cloneDeep(graph.nodes)
  const edges = cloneDeep(graph.edges)
  restoreTreeNodeClass(roots)
  const root = roots.find((r) => r.id === rootId && r.isRoot)
  if (!root) {
    return graph
  }
  const idx = (root.children?.length ?? 0) + 1
  const id =
    side === 'right'
      ? `dyn-r-${idx}-${Math.random().toString(36).slice(2, 7)}`
      : `dyn-l-${idx}-${Math.random().toString(36).slice(2, 7)}`
  const label = side === 'right' ? `右侧 #${idx}` : `左侧 #${idx}`
  const child = {
    ...mkNode(id, label),
    side,
    parent: root.id,
  }
  root.children = [...(root.children || []), child]
  edges.push(mkEndpointEdge(root.id, child.id, side))
  return { nodes: roots, edges }
}

/** 综合示例：单主根 + 可展开详情文案（Story：KitchenSink） */
export function buildKitchenSinkDemo() {
  const root = {
    ...mkNode('root-main', '主根（可展开详情）', {
      virtualHeight: { fold: 88, expand: 200 },
      detail:
        '详情区域：可在此放长说明。\n\n本页支持：左右加子节点、添加新根、展开/收起详情、缩略图与 Ctrl+滚轮缩放。',
    }),
    isRoot: true,
  }
  return { nodes: [root], edges: [] }
}

/**
 * 设置顶层根节点 content中的详情展开字段（与 MultiTreeCanvas 的 initialData 同步，避免仅 canvas.redraw 后在 setGraph 时丢失）
 * @param {string} rootId
 * @param {boolean} expanded
 */
export function setRootDetailExpanded(graph, rootId, expanded) {
  const roots = cloneDeep(graph.nodes)
  const edges = cloneDeep(graph.edges)
  restoreTreeNodeClass(roots)
  const root = roots.find((r) => r.id === rootId && r.isRoot)
  if (!root?.content) {
    return graph
  }
  root.content = { ...root.content, [EXPANSION_FIELD]: expanded }
  return { nodes: roots, edges }
}

/** 在顶层新增一棵根树（与其它根并列，无自动连线） */
export function addRootToGraph(graph) {
  const roots = cloneDeep(graph.nodes)
  const edges = cloneDeep(graph.edges)
  restoreTreeNodeClass(roots)
  const n = roots.filter((r) => r.isRoot).length + 1
  const id = `dyn-root-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`
  const newRoot = {
    ...mkNode(id, `新根 #${n}`),
    isRoot: true,
  }
  return { nodes: [...roots, newRoot], edges }
}

export function addChildToFirstRoot(graph, side) {
  const roots = cloneDeep(graph.nodes)
  const edges = cloneDeep(graph.edges)
  restoreTreeNodeClass(roots)
  const root = roots[0]
  if (!root) {
    return graph
  }
  const idx = (root.children?.length ?? 0) + 1
  const id =
    side === 'right'
      ? `dyn-r-${idx}-${Math.random().toString(36).slice(2, 7)}`
      : `dyn-l-${idx}-${Math.random().toString(36).slice(2, 7)}`
  const label = side === 'right' ? `右侧 #${idx}` : `左侧 #${idx}`
  const child = {
    ...mkNode(id, label),
    side,
    parent: root.id,
  }
  root.children = [...(root.children || []), child]
  edges.push(mkEndpointEdge(root.id, child.id, side))
  return { nodes: roots, edges }
}

export { EXPANSION_FIELD }
