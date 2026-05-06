import { Minimap } from 'butterfly-dag'
import { isNumber, min, max, cloneDeep, find, isNil } from 'lodash-es'

const modifyCSS = (ele, cssStyle) => {
  if (!ele || !ele.style) {
    return
  }
  Object.keys(cssStyle).forEach((key) => {
    ele.style[key] = cssStyle[key]
  })
}

const check = (v) => (isNumber(v) ? v : 0)

const RATIO_OFFSET = 500

class CustomMinimap extends Minimap {
  constructor(options) {
    super(options)
    this.options.radioOffset = options?.radioOffset || RATIO_OFFSET
    this.options.edges = options?.edges || []
  }

  _click2MoveCanvas(e) {
    if (e.target !== this.backgroundDOM?.children?.[0]) {
      return
    }
    const { clientX, clientY } = e
    const containerPos = [this.container.offsetLeft, this.container.offsetTop]
    const offset = this.$root.offset()
    const clickPos = [clientX - containerPos[0] - offset.left, clientY - containerPos[1] - offset.top]
    const viewportBBox = this.getViewportBBox()
    const minimapOffset = [
      clickPos[0] - viewportBBox.left - viewportBBox.width / 2,
      clickPos[1] - viewportBBox.top - viewportBBox.height / 2,
    ]
    const canvasOffset = this.options.offset
    const canvasMoveOffset = [
      canvasOffset[0] - minimapOffset[0] / this.ratio,
      canvasOffset[1] - minimapOffset[1] / this.ratio,
    ]
    this.options.move(canvasMoveOffset)
  }

  initViewportEvts() {
    let dragging = false
    let x = 0
    let y = 0
    let left = 0
    let top = 0

    this.viewportEvents = {
      mousedown: (e) => {
        if (e.target !== this.viewportDOM) {
          this._click2MoveCanvas(e)
          return
        }
        const viewportBBox = this.getViewportBBox()
        left = parseInt(viewportBBox.left, 10)
        top = parseInt(viewportBBox.top, 10)
        dragging = true
        x = e.clientX
        y = e.clientY
      },
      mousemove: (e) => {
        if (!dragging || isNil(e.clientX) || isNil(e.clientY)) {
          return
        }
        let dx = x - e.clientX
        let dy = y - e.clientY
        left -= dx
        top -= dy
        const { width: mapWidth, height: mapHeight, safeDistance } = this.options
        const { width: vpWidth, height: vpHeight } = this.getViewportBBox()
        if (
          left >= mapWidth - safeDistance ||
          top >= mapHeight - safeDistance ||
          left + vpWidth <= safeDistance ||
          top + vpHeight <= safeDistance
        ) {
          left += dx
          top += dy
        }
        modifyCSS(this.viewportDOM, {
          left: `${left}px`,
          top: `${top}px`,
        })
        const { minX, minY } = this.getBBox()
        const offset = this.$root.offset()
        const boffset = this.options.offset
        const ddx = (-left / this.ratio + offset.left - minX) * this.ratio
        const ddy = (-top / this.ratio + offset.top - minY) * this.ratio
        this.options.move([boffset[0] + ddx / this.ratio, boffset[1] + ddy / this.ratio])
        x = e.clientX
        y = e.clientY
      },
      mouseleave: () => {
        dragging = false
      },
      mouseup: () => {
        dragging = false
      },
    }
    Object.keys(this.viewportEvents).forEach((key) => {
      window.addEventListener(key, this.viewportEvents[key], { passive: true })
    })
  }

  getItemsPoint = () => {
    const nodes = cloneDeep(this.options.nodes)
    const groups = cloneDeep(this.options.groups)
    const edges = cloneDeep(this.options.edges || [])
    const { canvas2terminal } = this.options
    const height = this.$root.height()
    const width = this.$root.width()
    nodes.push({ left: 0, top: 0, height: 1, width: 1 })
    nodes.push({ left: width, top: height, height: 1, width: 1 })
    for (const node of nodes) {
      if (node.group) {
        const group = find(groups, { id: node.group })
        if (!group) {
          continue
        }
        node.rleft = group.left + node.left
        node.rtop = group.top + node.top
        continue
      }
      node.rleft = node.left
      node.rtop = node.top
    }
    groups.forEach((group) => {
      const leftTop = [group.left, group.top]
      const rightBottom = [group.left + group.width, group.top + group.height]
      const screenLeftTop = canvas2terminal(leftTop)
      const screenRightBottom = canvas2terminal(rightBottom)
      group.screenLeftTop = screenLeftTop
      group.screenRightBottom = screenRightBottom
      group.left = screenLeftTop[0]
      group.top = screenLeftTop[1]
      group.width = screenRightBottom[0] - screenLeftTop[0]
      group.height = screenRightBottom[1] - screenLeftTop[1]
    })
    nodes.forEach((node) => {
      const leftTop = [node.rleft, node.rtop]
      const rightBottom = [node.rleft + node.width, node.rtop + node.height]
      const screenLeftTop = canvas2terminal(leftTop)
      const screenRightBottom = canvas2terminal(rightBottom)
      node.left = screenLeftTop[0]
      node.top = screenLeftTop[1]
      node.width = screenRightBottom[0] - screenLeftTop[0]
      node.height = screenRightBottom[1] - screenLeftTop[1]
    })
    edges.forEach((edge) => {
      edge.breakPoints.forEach((points) => {
        const leftTop = [points.x, points.y]
        const screenLeftTop = canvas2terminal(leftTop)
        points.rx = points.x
        points.ry = points.y
        points.x = screenLeftTop[0]
        points.y = screenLeftTop[1]
      })
    })
    return { groups, nodes, edges }
  }

  renderBG() {
    const cvsCtx = this.cvsCtx
    const { width, height, nodeColor, groupColor, activeNodeColor, activeGroupColor } = this.options
    const cvsRatio = this.cvsRatio
    cvsCtx.clearRect(0, 0, width, height)
    const { nodes, groups, edges = [] } = this.getItemsPoint()
    const { minX, minY } = this.getBBox()
    groups.forEach((group) => {
      const left = (group.left - minX) * this.ratio
      const top = (group.top - minY) * this.ratio
      const w = group.width * this.ratio
      const h = group.height * this.ratio
      cvsCtx.fillStyle = group.minimapActive ? activeGroupColor : groupColor
      cvsCtx.fillRect(left / cvsRatio, top / cvsRatio, w / cvsRatio, h / cvsRatio)
    })
    nodes.forEach((node) => {
      const left = (node.left - minX) * this.ratio
      const top = (node.top - minY) * this.ratio
      const w = node.width * this.ratio
      const h = node.height * this.ratio
      cvsCtx.fillStyle = node.minimapActive ? activeNodeColor : nodeColor
      cvsCtx.fillRect(left / cvsRatio, top / cvsRatio, w / cvsRatio, h / cvsRatio)
    })
    edges.forEach((edge) => {
      cvsCtx.lineWidth = 0.7
      cvsCtx.lineJoin = 'round'
      cvsCtx.strokeStyle = nodeColor
      cvsCtx.beginPath()
      edge.breakPoints.forEach((point, index) => {
        const px = ((point.x - minX) * this.ratio) / cvsRatio
        const py = ((point.y - minY) * this.ratio) / cvsRatio
        if (index === 0) {
          cvsCtx.moveTo(px, py)
        } else {
          cvsCtx.lineTo(px, py)
        }
      })
      cvsCtx.stroke()
    })
  }

  setRatio() {
    const { height, width } = this.options
    const graphSize = this.getBBox()
    if (graphSize.width === 0 || graphSize.height === 0) {
      return 0
    }
    const ratio = Math.min(
      width / (graphSize.width + this.options.radioOffset),
      height / (graphSize.height + this.options.radioOffset),
    )
    this.ratio = Number(ratio.toFixed(2))
  }

  _getCenterOffset(contentWidth, contentHeight) {
    if (!contentWidth || !contentHeight) {
      return [0, 0]
    }
    const { width, height } = this.options
    const ddx = (width / this.ratio - contentWidth) / 2
    const ddy = (height / this.ratio - contentHeight) / 2
    return [check(ddx), check(ddy)]
  }

  getBBox() {
    const { nodes, groups } = this.getItemsPoint()
    const allTop = []
    const allLeft = []
    const allBottom = []
    const allRight = []
    const allNodes = [...nodes, ...groups]
    allNodes.forEach((node) => {
      allTop.push(node.top)
      allLeft.push(node.left)
      allBottom.push(node.top + node.height)
      allRight.push(node.left + node.width)
    })
    const minX = check(min(allLeft))
    const minY = check(min(allTop))
    const maxX = check(max(allRight))
    const maxY = check(max(allBottom))
    const w = maxX - minX
    const h = maxY - minY
    const [centerOffsetX, centerOffsetY] = this._getCenterOffset(w, h)
    return {
      minX: minX - centerOffsetX,
      minY: minY - centerOffsetY,
      width: w,
      height: h,
    }
  }

  update({ nodes = [], groups = [], zoom = 1, offset = [0, 0], edges = [] }) {
    this.options.nodes = nodes
    this.options.groups = groups
    this.options.zoom = zoom
    this.options.offset = offset
    this.options.edges = edges
    this.debounceRender()
  }
}

export default CustomMinimap
