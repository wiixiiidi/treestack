import 'butterfly-dag/dist/index.css'

export { default as CustomTreeCanvas } from './canvas/CustomTreeCanvas.js'
export { default as TreeCanvas } from './canvas/CustomTreeCanvas.js'
export { default as CustomTreeNode } from './nodes/BaseTreeNode.js'
export { default as TreeNode } from './nodes/BaseTreeNode.js'
export { default as CustomMinimap } from './minimap/CustomMinimap.js'
export { default as HierarchyLayouts } from './hierarchy/layout.js'
export { scopeCompareEndpoints } from './canvas/scopeCompare.js'
export { detachMouseDownEvent } from './canvas/mouseAttach.js'

export { Canvas, Group, Node, Edge } from 'butterfly-dag'

export type { MultiTreeCanvasExtensionOptions, CompareNodeContent } from './types.js'

export { MultiTreeCanvas } from './react/MultiTreeCanvas'
export type { MultiTreeCanvasHandle, MultiTreeCanvasProps } from './react/MultiTreeCanvas'
