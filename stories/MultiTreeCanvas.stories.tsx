import type { Meta, StoryObj } from '@storybook/react'
import { useEffect, useRef, useState, type ComponentProps, type CSSProperties } from 'react'
import { MultiTreeCanvas } from '../src/react/MultiTreeCanvas'
import {
  addChildToFirstRoot,
  addChildToRootById,
  addRootToGraph,
  buildBilateralChildrenDemo,
  buildExpandDetailDemo,
  buildKitchenSinkDemo,
  buildSingleRootForAddDemo,
  buildTwoRootDemo,
  EXPANSION_FIELD,
  setRootDetailExpanded,
} from './helpers/demoTree.js'
import type { MultiTreeCanvasHandle } from '../src/react/MultiTreeCanvas'

const layout = {
  type: 'compactBox',
  options: {
    direction: 'H',
    getId(d: { id: string }) {
      return d.id
    },
    getSide(d: { data?: { side?: string; options?: { side?: string } } }) {
      return d.data?.side || d.data?.options?.side || 'left'
    },
    getHeight(d: { data?: { content?: Record<string, unknown> & { virtualHeight?: { fold?: number; expand?: number } } } }) {
      const content = d?.data?.content ||
        (d as { data?: { options?: { content?: Record<string, unknown> } } }).data?.options?.content
      const fold = content?.virtualHeight?.fold ?? 108
      const expand = content?.virtualHeight?.expand ?? 108
      if (content?.[EXPANSION_FIELD]) {
        return expand
      }
      return fold
    },
    getWidth() {
      return 400
    },
    getHGap() {
      return 64
    },
    getVGap() {
      return 8
    },
    getSubTreeSep(d: { children?: unknown[] }) {
      if (!d.children || !d.children.length) {
        return 0
      }
      return 5
    },
  },
}

const baseCanvasOptions = {
  disLinkable: false,
  linkable: false,
  draggable: false,
  zoomable: false,
  moveable: true,
  theme: {
    edge: {
      shapeType: 'Manhattan',
      type: 'endpoint',
      hasRadius: true,
      arrow: false,
    },
  },
  layout,
  compareNodeContent: (a: { title?: string }, b: { title?: string }) =>
    String(a?.title ?? '').localeCompare(String(b?.title ?? ''), 'zh-Hans-CN', { numeric: true }),
  centerRootsOffsetTop: 180,
}

const meta = {
  title: 'treestack/MultiTreeCanvas',
  component: MultiTreeCanvas,
  render: (args: ComponentProps<typeof MultiTreeCanvas>) => (
    <div style={{ padding: 16, background: '#2a2a2a', minHeight: '100vh' }}>
      <MultiTreeCanvas {...args} />
    </div>
  ),
} satisfies Meta<typeof MultiTreeCanvas>

export default meta

type Story = StoryObj<typeof MultiTreeCanvas>

export const TwoRoots: Story = {
  args: {
    options: baseCanvasOptions,
    initialData: buildTwoRootDemo(),
    style: { height: 560, background: '#1e1e1e' },
  },
}

const toolbarBtn: CSSProperties = {
  padding: '8px 14px',
  borderRadius: 6,
  border: '1px solid #555',
  background: '#3a3a3a',
  color: '#eee',
  cursor: 'pointer',
  fontSize: 13,
}

/** 静态：根节点同时挂左右子树与连线 */
export const BilateralChildren: Story = {
  args: {
    options: baseCanvasOptions,
    initialData: buildBilateralChildrenDemo(),
    style: { height: 520, background: '#1e1e1e' },
  },
}

/** 交互：在首棵根上动态添加左/右侧子节点（随 initialData 全量 redraw） */
export const InteractiveAddNodes: Story = {
  render: () => {
    const [graph, setGraph] = useState(() => buildSingleRootForAddDemo())

    return (
      <div style={{ padding: 16, background: '#2a2a2a', minHeight: '100vh' }}>
        <div style={{ marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" style={toolbarBtn} onClick={() => setGraph((g) => addChildToFirstRoot(g, 'left'))}>
            添加左侧节点
          </button>
          <button type="button" style={toolbarBtn} onClick={() => setGraph((g) => addChildToFirstRoot(g, 'right'))}>
            添加右侧节点
          </button>
        </div>
        <MultiTreeCanvas options={baseCanvasOptions} initialData={graph} style={{ height: 480, background: '#1e1e1e' }} />
      </div>
    )
  },
}

/** 交互：展开 / 收起节点内详情（redraw + expandNode合并展开状态） */
export const ExpandDetail: Story = {
  render: () => {
    const ref = useRef<MultiTreeCanvasHandle>(null)

    const applyExpanded = (expanded: boolean) => {
      const canvas = ref.current?.getCanvas()
      if (!canvas) {
        return
      }
      canvas.redraw(undefined, { expandNode: { id: 'root-detail', [EXPANSION_FIELD]: expanded } }, () => {})
    }

    return (
      <div style={{ padding: 16, background: '#2a2a2a', minHeight: '100vh' }}>
        <div style={{ marginBottom: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" style={toolbarBtn} onClick={() => applyExpanded(true)}>
            展开详情
          </button>
          <button type="button" style={toolbarBtn} onClick={() => applyExpanded(false)}>
            收起详情
          </button>
        </div>
        <MultiTreeCanvas
          ref={ref}
          options={baseCanvasOptions}
          initialData={buildExpandDetailDemo()}
          style={{ height: 440, background: '#1e1e1e' }}
        />
      </div>
    )
  },
}

const KITCHEN_SINK_MAIN_ROOT_ID = 'root-main'

/** 综合：左右加子节点、加根、详情展开收起、缩略图 + Ctrl+滚轮缩放 */
export const KitchenSink: Story = {
  render: () => {
    const ref = useRef<MultiTreeCanvasHandle>(null)
    const [graph, setGraph] = useState(() => buildKitchenSinkDemo())

    useEffect(() => {
      const t = window.setTimeout(() => {
        const canvas = ref.current?.getCanvas()
        if (!canvas) {
          return
        }
        canvas.setZoomConfig(true, true, 0.5, 1.5)
        canvas.setCustomMinimap(true, {
          width: 160,
          height: 96,
          nodeColor: '#ffffff',
          events: ['system.minimap.update'],
          containerStyle: { left: '16px', bottom: '16px' },
        })
        canvas.emit('system.minimap.update')
      }, 400)
      return () => window.clearTimeout(t)
    }, [])

    useEffect(() => {
      ref.current?.getCanvas()?.emit('system.minimap.update')
    }, [graph])

    return (
      <div style={{ padding: 16, background: '#2a2a2a', minHeight: '100vh' }}>
        <div
          style={{
            marginBottom: 10,
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <span style={{ color: '#aaa', fontSize: 12, marginRight: 4 }}>主根子节点：</span>
          <button
            type="button"
            style={toolbarBtn}
            onClick={() => setGraph((g) => addChildToRootById(g, KITCHEN_SINK_MAIN_ROOT_ID, 'left'))}
          >
            左侧子节点
          </button>
          <button
            type="button"
            style={toolbarBtn}
            onClick={() => setGraph((g) => addChildToRootById(g, KITCHEN_SINK_MAIN_ROOT_ID, 'right'))}
          >
            右侧子节点
          </button>
          <span style={{ color: '#666', margin: '0 4px' }}>|</span>
          <button type="button" style={toolbarBtn} onClick={() => setGraph((g) => addRootToGraph(g))}>
            添加根节点
          </button>
          <span style={{ color: '#666', margin: '0 4px' }}>|</span>
          <button
            type="button"
            style={toolbarBtn}
            onClick={() => setGraph((g) => setRootDetailExpanded(g, KITCHEN_SINK_MAIN_ROOT_ID, true))}
          >
            展开详情
          </button>
          <button
            type="button"
            style={toolbarBtn}
            onClick={() => setGraph((g) => setRootDetailExpanded(g, KITCHEN_SINK_MAIN_ROOT_ID, false))}
          >
            收起详情
          </button>
        </div>
        <p style={{ margin: '0 0 12px', color: '#888', fontSize: 12 }}>
          缩略图左下角；画布内按住 <strong>Ctrl</strong>（Mac 为 <strong>Command</strong>）并滚轮缩放。
        </p>
        <MultiTreeCanvas
          ref={ref}
          options={baseCanvasOptions}
          initialData={graph}
          style={{ height: 560, background: '#1e1e1e' }}
        />
      </div>
    )
  },
}

export const WithMinimap: Story = {
  args: {
    ...TwoRoots.args,
  },
  render: (args) => {
    const ref = useRef<MultiTreeCanvasHandle>(null)
    useEffect(() => {
      const t = window.setTimeout(() => {
        const canvas = ref.current?.getCanvas()
        if (!canvas) {
          return
        }
        canvas.setZoomConfig(true, true, 0.5, 1.5)
        canvas.setCustomMinimap(true, {
          width: 160,
          height: 96,
          nodeColor: '#ffffff',
          events: ['system.minimap.update'],
          containerStyle: { left: '16px', bottom: '16px' },
        })
        canvas.emit('system.minimap.update')
      }, 400)
      return () => window.clearTimeout(t)
    }, [])
    return (
      <div style={{ padding: 16, background: '#2a2a2a', minHeight: '100vh' }}>
        <MultiTreeCanvas ref={ref} {...args} />
      </div>
    )
  },
}
