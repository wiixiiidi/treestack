export type CompareNodeContent = (a: unknown, b: unknown) => number

/** 在 butterfly-dag TreeCanvas 构造参数之外，本库扩展的选项 */
export interface MultiTreeCanvasExtensionOptions {
  /** 节点内容排序，默认不排序 */
  compareNodeContent?: CompareNodeContent
  /** 多树布局后根区域纵向偏移，默认 180 */
  centerRootsOffsetTop?: number
  /**
   * `node.options.content` 上表示「详情/子块是否展开」的布尔字段名。
   * 默认 `detailExpanded`；若你方数据已用其它字段名，传入即可。
   */
  expansionField?: string
  /** `_centerRoots` 估算用宽度，默认 400 */
  rootBoxWidth?: number
}
