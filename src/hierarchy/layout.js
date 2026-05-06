import Hierarchy from '@antv/hierarchy'

function translateData(data) {
  let queue = [data]
  const nodeList = []
  while (queue.length > 0) {
    const node = queue.pop()
    const newNode = node.data
    newNode.left = node.x
    newNode.top = node.y
    newNode.treePos = {
      hgap: node.hgap,
      vgap: node.vgap,
      x: node.x,
      y: node.y,
      depth: node.depth,
      side: node.side,
    }
    nodeList.push(newNode)
    queue = queue.concat(node.children)
  }
  return nodeList[0]
}

export default {
  compactBox: (data, options) => translateData(Hierarchy.compactBox(data, options)),
  dendrogram: (data, options) => translateData(Hierarchy.dendrogram(data, options)),
  indented: (data, options) => translateData(Hierarchy.indented(data, options)),
  mindmap: (data, options) => translateData(Hierarchy.mindmap(data, options)),
}
