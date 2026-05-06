import { TreeNode } from 'butterfly-dag'

class BaseTreeNode extends TreeNode {
  /**
   * @param {HTMLElement} el
   * @param {{ id: string, top: number, left: number }} layout
   */
  _renderInto(el, layout) {
    const content = this.options?.content || {}
    const title = String(content.title ?? this.options?.title ?? '')
    const detail = content.detail != null ? String(content.detail) : ''
    const vh = content.virtualHeight || { fold: 96, expand: 140 }
    const expansionKey = this.options.expansionField || 'detailExpanded'
    const expanded = !!content[expansionKey]
    const h = expanded ? (vh.expand ?? 96) : (vh.fold ?? 96)
    const w =
      typeof this.options?.width === 'number' && this.options.width > 0
        ? this.options.width
        : 400

    el.id = layout.id
    el.className = 'node treestack-base-node'
    el.style.cssText = [
      'position:absolute',
      `top:${layout.top}px`,
      `left:${layout.left}px`,
      `width:${w}px`,
      `min-height:${h}px`,
      'box-sizing:border-box',
      'border:1px solid #666',
      'border-radius:6px',
      'background:#2d2d2d',
      'color:#eaeaea',
      'font:13px/1.4 system-ui,sans-serif',
      'padding:10px 12px',
      'display:flex',
      'flex-direction:column',
      'align-items:stretch',
      'gap:8px',
      'word-break:break-word',
    ].join(';')

    el.replaceChildren()
    const titleEl = document.createElement('div')
    titleEl.style.fontWeight = '600'
    titleEl.textContent = title
    el.appendChild(titleEl)
    if (expanded && detail) {
      const detailEl = document.createElement('div')
      detailEl.style.fontSize = '12px'
      detailEl.style.color = '#b0b0b0'
      detailEl.style.lineHeight = '1.5'
      detailEl.style.whiteSpace = 'pre-wrap'
      detailEl.textContent = detail
      el.appendChild(detailEl)
    }
  }

  draw = (opts) => {
    const node = document.createElement('div')
    this._renderInto(node, { id: opts.id, top: opts.top, left: opts.left })
    return node
  }

  updated() {
    if (!this.dom) {
      return
    }
    this._renderInto(this.dom, { id: this.id, top: this.top, left: this.left })
  }

  collapse({ side = '' } = {}) {
    this._emit('InnerEvents', {
      type: 'node:collapse.custom',
      nodeId: this.id,
      side,
    })
    if (!side) {
      this.collapsed = true
    }
  }

  expand({ nodes = [], side = '' } = {}) {
    this._emit('InnerEvents', {
      type: 'node:expand.custom',
      nodeId: this.id,
      nodes,
      side,
    })
    if (!side) {
      delete this.collapsed
    }
  }
}

export default BaseTreeNode
