import {
  forwardRef,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type CSSProperties,
} from 'react'
import { cloneDeep } from 'lodash-es'
import CustomTreeCanvas from '../canvas/CustomTreeCanvas.js'

export type MultiTreeCanvasHandle = {
  getCanvas: () => InstanceType<typeof CustomTreeCanvas> | null
}

export type MultiTreeCanvasProps = {
  /** 传给 CustomTreeCanvas 的选项（勿传 root，由组件挂载容器提供） */
  options: Omit<ConstructorParameters<typeof CustomTreeCanvas>[0], 'root'> &
 Partial<Pick<ConstructorParameters<typeof CustomTreeCanvas>[0], 'root'>>
  /** 首次挂载后绘制的数据 `{ nodes, edges }` */
  initialData?: { nodes: unknown[]; edges: unknown[] }
  className?: string
  style?: CSSProperties
}

export const MultiTreeCanvas = forwardRef<MultiTreeCanvasHandle, MultiTreeCanvasProps>(
  function MultiTreeCanvas({ options, initialData, className, style }, ref) {
    const rootRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<InstanceType<typeof CustomTreeCanvas> | null>(null)

    useImperativeHandle(ref, () => ({
      getCanvas: () => canvasRef.current,
    }))

    useLayoutEffect(() => {
      const el = rootRef.current
      if (!el) {
        return
      }
      const { root: _ignored, ...rest } = options as Record<string, unknown>
      const canvas = new CustomTreeCanvas({
        ...rest,
        root: el,
      } as ConstructorParameters<typeof CustomTreeCanvas>[0])
      canvasRef.current = canvas
      return () => {
        const c = canvas as InstanceType<typeof CustomTreeCanvas> & { destroy?: () => void }
        try {
          c.setCustomMinimap?.(false)
          c.destroy?.()
        } catch {
          /* ignore */
        }
        el.replaceChildren()
        canvasRef.current = null
      }
    }, [])

    /**
     * butterfly-dag 的 _handleTreeNodes 会把 opts.nodes 当作队列并对原数组 pop，会清空传入的数组。
     * 必须深拷贝后再 redraw，否则会破坏 React state 里的 graph.nodes。
     */
    useLayoutEffect(() => {
      if (!canvasRef.current || !initialData) {
        return
      }
      canvasRef.current.redraw(cloneDeep(initialData), {}, () => {})
    }, [initialData])

    return (
      <div
        ref={rootRef}
        className={className}
        style={{ width: '100%', minHeight: 400, position: 'relative', ...style }}
      />
    )
  },
)
