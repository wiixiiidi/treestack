import {
    assign,
    get,
    cloneDeep,
    difference,
    differenceBy,
    filter,
    some,
    uniqBy,
} from 'lodash-es'
import Hierarchy from '../hierarchy/layout.js'
import { TreeCanvas, Node as BfNode } from 'butterfly-dag'
import CustomMinimap from '../minimap/CustomMinimap.js'
import { attachMouseDownEvent } from './mouseAttach.js'
import { check } from '../utils.js'

// 每棵树添加偏移量
const nodesAddOffset = (nodes, offset = [0, 0]) => {
    nodes.forEach(node => {
        node.left += offset[0]
        node.top += offset[1]
        if (node.children && Array.isArray(node.children) && node.children.length > 0) {
            nodesAddOffset(node.children, offset)
        }
    })
}

const HORIZONTAL_GAP = 16

class CustomTreeCanvas extends TreeCanvas {
    constructor(options) {
        super(options);
        /** @type {(a: unknown, b: unknown) => number} */
        this._compareNodeContent =
            typeof options.compareNodeContent === 'function' ? options.compareNodeContent : () => 0
        this._centerRootsOffsetTop =
            options.centerRootsOffsetTop !== undefined ? options.centerRootsOffsetTop : 180
        this._expansionField =
            options.expansionField !== undefined ? options.expansionField : 'detailExpanded'
        this._rootBoxWidth = options.rootBoxWidth !== undefined ? options.rootBoxWidth : 400
        // 记录根节点折叠单侧时的节点
        this._sideCollapsedNodes = []
        this._mouseEventHandler()
        // 保存已绘制树的层高，解决跨树偏移
        this._preTreesLevelHeight = null
        this._expandedNodeIds = []
        /** @type {{ id: string, top: number }}用于 relayout 后纵向对齐的锚点节点 */
        this._expandedAnchor = {
            id: '',
            top: 0
        }
        this._addEventListener()
    }

    // 获取树中每层节点的最高点和最低点
    _getTreeLevelHeight(treeNodes) {
        const res = {}
        treeNodes.forEach(node => {
            const content = node?.content || node?.options?.content
            // 根节点单侧被折叠时，不参与计算
            const isRootCollapsedSide = this._sideCollapsedNodes.includes(node.id)
            if (!content || isRootCollapsedSide) {
                return
            }
            const { left, top } = node
            const expanded = !!content[this._expansionField]
            const { virtualHeight } = content
            const nodeHeight = expanded ? virtualHeight.expand : virtualHeight.fold
            if (res[left]) {
                res[left].maxBottom = Math.max(res[left].maxBottom, top + nodeHeight)
                res[left].minTop = Math.min(res[left].minTop, top)
            } else {
                res[left] = {
                    maxBottom: top + nodeHeight,
                    minTop: top,
                }
            }
        })
        return res
    }

    // 计算两个棵树中每层节点纵向最大偏移量
    _addOffsetBetweenTrees(preTreeLevelHeight, nextTreeLevelHeight) {
        const preTreeHeightKeys = Object.keys(preTreeLevelHeight)
        const nextTreeHeightKeys = Object.keys(nextTreeLevelHeight)

        let minOffset = Number.MIN_SAFE_INTEGER
        if (preTreeHeightKeys.length > nextTreeHeightKeys.length) {
            // 下一颗树更短
            nextTreeHeightKeys.forEach(key => {
                if (preTreeLevelHeight[key]) {
                    const currentOffset = Math.abs(preTreeLevelHeight[key].maxBottom - nextTreeLevelHeight[key].minTop)
                    minOffset = Math.max(minOffset, currentOffset)
                }
            })
        } else {
            // 前一颗树更短
            preTreeHeightKeys.forEach(key => {
                if (nextTreeLevelHeight[key]) {
                    const currentOffset = Math.abs(preTreeLevelHeight[key].maxBottom - nextTreeLevelHeight[key].minTop)
                    minOffset = Math.max(minOffset, currentOffset)
                }
            })
        }
        return minOffset
    }

    // 根节点居中
    _centerRoots(rootNodes, offsetTop) {
        let minX = Number.MAX_SAFE_INTEGER
        let minY = Number.MAX_SAFE_INTEGER
        let maxX = Number.MIN_SAFE_INTEGER
        let maxY = Number.MIN_SAFE_INTEGER
        rootNodes.forEach(root => {
            const content = root?.content || root?.options?.content
            minX = Math.min(minX, root.left)
            minY = Math.min(minY, root.top)
            maxX = Math.max(maxX, root.left + this._rootBoxWidth)
            maxY = Math.max(maxY, root.top + content.virtualHeight.fold)
        })
        minX = check(minX)
        minY = check(minY)
        maxX = check(maxX)
        maxY = check(maxY)
        const contentWidth = maxX - minX
        const contentHeight = maxY - minY
        let offsetX = -minX + this._rootWidth / 2 - contentWidth / 2
        let offsetY = -minY + this._rootHeight / 2 - contentHeight / 2
        // 根节纵向偏移据容器顶部位置
        if (offsetTop) {
            offsetY = -minY + offsetTop
        }
        rootNodes.forEach(root => {
            nodesAddOffset([root], [offsetX, offsetY])
        })
    }

    _sortCompare(left, right) {
        return this._compareNodeContent(left, right)
    }

    _handleTreeNodes(data, isFlat) {
        if (isFlat) {
            return data;
        } else {
            let queue = Array.isArray(data) ? data : [data];
            queue.sort((left, right) => this._sortCompare(right.content, left.content));
            let nodeList = [];
            while (queue.length > 0) {
                let node = queue.pop();
                nodeList.push(node);
                if (node.children && node.children.length > 0) {
                    node.children.forEach((child) => {
                        child.parent = node.id;
                    });
                    node.children.sort((left, right) => this._sortCompare(left.content, right.content));
                    queue = queue.concat(node.children);
                }
            }
            return nodeList;
        }
    }

    _hierarchyLayout(root, type = 'compactBox') {
        const NODE_SIZE = 96;
        const NODE_WIDTH = 400;
        const PEM = 5;
        Hierarchy[type](root, assign({
            direction: 'H',
            getId(d) {
                return d.id;
            },
            getHeight(d) {
                if (d.isRoot) {
                    return NODE_SIZE * 2;
                }
                return NODE_SIZE;
            },
            getWidth(d) {
                if (d.isRoot) {
                    return NODE_WIDTH * 2;
                }
                return NODE_WIDTH;
            },
            getHGap(d) {
                return 100;
            },
            getVGap(d) {
                return 30;
            },
            getSubTreeSep(d) {
                if (!d.children || !d.children.length) {
                    return 0;
                }
                return PEM;
            }
        }, get(this, 'layout.options', {})));
    }

    _updatePreTreesLevelHeight(root) {
        const treeNodes = this._handleTreeNodes(cloneDeep(root))
        const curTreeLevelHeight = this._getTreeLevelHeight(treeNodes)
        const allHeightKeys = [...new Set([...Object.keys(this._preTreesLevelHeight), ...Object.keys(curTreeLevelHeight)])]
        allHeightKeys.forEach(key => {
            const preItemHeight = this._preTreesLevelHeight[key]
            const curItemHeight = curTreeLevelHeight[key]
            if (curItemHeight) {
                if (!preItemHeight) {
                    this._preTreesLevelHeight[key] = curItemHeight
                } else {
                    this._preTreesLevelHeight[key] = {
                        minTop: Math.min(preItemHeight.minTop, curItemHeight.minTop),
                        maxBottom: Math.max(preItemHeight.maxBottom, curItemHeight.maxBottom),
                    }
                }
            }
        })
    }

    /** relayout 后将锚点节点在纵向上对齐到上次位置 */
    _snapExpandedAnchorVertically(rootNodes, onlyRoot = false) {
        const anchorNode = this._handleTreeNodes(cloneDeep(rootNodes)).find(node => node.id === this._expandedAnchor.id)
        if (anchorNode) {
            if (onlyRoot && !anchorNode.isRoot) {
                return
            }
            const offsetY = check(this._expandedAnchor.top - anchorNode.top)
            nodesAddOffset(rootNodes, [0, offsetY])
        }
    }

    _autoLayout(options) {
        let rootNode = options.nodes.filter((item) => {
            return item.isRoot;
        });
        if (!rootNode) {
            return;
        }
        // 这部分需要优化
        let type = get(this, 'layout.type', 'compactBox');
        if (Hierarchy[type]) {
            // 计算多棵树
            rootNode.forEach((root, index) => {
                this._hierarchyLayout(root, type)
                const treeNodes = this._handleTreeNodes(cloneDeep(root))
                const curTreeLevelHeight = this._getTreeLevelHeight(treeNodes)
                if (index === 0) {
                    // 初始化第一棵树层高映射
                    this._preTreesLevelHeight = curTreeLevelHeight
                } else {
                    const offset = this._addOffsetBetweenTrees(this._preTreesLevelHeight, curTreeLevelHeight)
                    const final = offset + HORIZONTAL_GAP
                    nodesAddOffset([root], [0, final])
                    this._updatePreTreesLevelHeight(root)
                }
            })
            this._preTreesLevelHeight = null
            this._centerRoots(rootNode, this._centerRootsOffsetTop)
            this._snapExpandedAnchorVertically(rootNode, true)
        }
    }

    getRootNode() {
        return this.nodes.filter((item) => {
            return item.isRoot;
        });
    }

    /** 根据 redraw入参合并「当前展开」节点 id 列表 */
    _mergeExpandedIdsFromRedrawParams(patch) {
        const id = patch.id
        const isExpanded = !!patch[this._expansionField]
        if (!id) {
            return
        }
        const index = this._expandedNodeIds.findIndex((item) => item === id)
        if (index !== -1) {
            if (!isExpanded) {
                this._expandedNodeIds.splice(index, 1)
            }
        } else {
            this._expandedNodeIds.push(id)
        }
        this._expandedAnchor = {
            id: id,
            top: this.nodes.find(node => node.id === id)?.top || 0
        }
    }

    redraw(data, params, callback) {
        if (data) {
            this.removeNodes(this.nodes.map((item) => item.id) || []);
            this.clearActionQueue();
            this.draw(data || {}, params, callback);
        } else {
            let rootNode = this.getRootNode();
            let tree = [];
            let tmpTreeObj = {};
            let queue = Array.isArray(rootNode) ? rootNode : [rootNode];
            const { expandNode = {} } = params || {}
            this._mergeExpandedIdsFromRedrawParams(expandNode)
            while (queue.length > 0) {
                let node = queue.pop();
                let obj = {
                    id: node.id
                };
                if (tmpTreeObj[node.id]) {
                    obj = tmpTreeObj[node.id];
                } else {
                    tmpTreeObj[obj.id] = obj;
                }
                if (node.isRoot) {
                    obj['isRoot'] = node.isRoot;
                }
                if (node.collapsed) {
                    obj['collapsed'] = node.collapsed;
                }
                if (node.options) {
                    node.options.content[this._expansionField] = this._expandedNodeIds.includes(node.id)
                    obj['options'] = node.options;
                }
                tree.push(obj);
                if (node.children && node.children.length > 0) {
                    obj.children = [];
                    node.children.forEach((child) => {
                        let _childObj = {
                            id: child.id
                        };
                        if (tmpTreeObj[child.id]) {
                            _childObj = tmpTreeObj[child.id];
                        } else {
                            tmpTreeObj[child.id] = _childObj;
                        }
                        if (child.isRoot) {
                            _childObj['isRoot'] = child.isRoot;
                        }
                        if (child.collapsed) {
                            _childObj['collapsed'] = child.collapsed;
                        }
                        if (child.options) {
                            child.options.content[this._expansionField] = this._expandedNodeIds.includes(child.id)
                            _childObj['options'] = child.options;
                        }
                        obj.children.push(_childObj);
                    });
                    queue = queue.concat(node.children);
                }
            }
            let nodes = tree.filter((item) => {
                return true;
            });
            nodes.sort((left, right) => this._sortCompare(left.options?.content || left.options, right.options?.content || right.options));
            if (!get(params, 'isNotRelayout')) {
                this._autoLayout({
                    nodes: nodes,
                    edges: [],
                    groups: []
                });
            }
            this.nodes.forEach((item) => {
                if (item.subCollapsed) {
                    return;
                }
                item?.endpoints?.forEach(endpoint => {
                    endpoint.updatePos();
                });
                let obj = tmpTreeObj[item.id];
                // 处理多棵树不兼容问题
                if (obj && (item.top !== obj.top || item.left !== obj.left)) {
                    item.options.top = obj.top;
                    item.options.left = obj.left;
                    item.options.treePos = obj.treePos;
                    item.moveTo(obj.left, obj.top);
                }
            });
            this.nodes.forEach((item) => {
                if (item.subCollapsed) {
                    return;
                }
                if (typeof item.updated === 'function') {
                    item.updated();
                }
                item?.endpoints?.forEach(endpoint => {
                    endpoint.updatePos();
                });
            });
            this.edges.forEach((item) => {
                item.redraw();
            });
            callback && callback({
                nodes: this.nodes,
                edges: this.edges,
                groups: this.groups
            });
        }
        this.emit('system.canvas.redraw');
        this.emit('events', {
            type: 'canvas:redraw'
        });
    }

    _addEventListener() {
        super._addEventListener();
        this.on('InnerEvents', (data) => {
            if (data.type === 'node:collapse.custom') {
                this.collapseNode(data.nodeId, data.side);
            } else if (data.type === 'node:expand.custom') {
                this.expandNode(data.nodeId, data.nodes, data.side);
            }
        });
    }

    // 根据节点配置对象生成节点类
    _genChildrenNodes(nodes) {
        const res = []
        if (nodes && nodes.length > 0) {
            const result = nodes.filter((node) => {
                if (node.group) {
                    let _existGroup = this.getGroup(node.group);
                    if (!_existGroup) {
                        console.warn(`nodeId为${node.id}的节点找不到groupId为${node.group}的节点组，因此无法渲染`);
                        return false;
                    }
                }
                return true;
            }).map((node) => {
                let _nodeObj = null;
                if (node instanceof BfNode || node.__type === 'node') {
                    _nodeObj = node;
                } else {
                    const _NodeClass = node.Class || this._NodeClass;
                    _nodeObj = new _NodeClass(
                        assign({}, this.global.isCloneDeep ? cloneDeep(node) : node, {
                            _global: this.global,
                            _on: this.on.bind(this),
                            _emit: this.emit.bind(this),
                            _endpointLimitNum: this.theme.endpoint.limitNum,
                            draggable: node.draggable !== undefined ? node.draggable : this.draggable
                        })
                    );
                }

                if (this._isExistNode(_nodeObj)) {
                    // 后续用新的node代码旧的node
                    console.warn(`node:${_nodeObj.id} has existed`);
                    return;
                }

                // 节点初始化，假如已经存在过的节点就不需要重绘了
                let initObj = {};
                if (_nodeObj.dom) {
                    initObj['dom'] = _nodeObj.dom;
                }
                _nodeObj._init(initObj);
                return _nodeObj;
            }).filter((item) => {
                return !!item;
            });

            res.push(...result)
        }
        return res
    }

    // 展开树节点时, 支持添加新节点, 根节点支持展开指定子树
    expandNode(nodeId, nodes, side) {
        let targetNode = this.getNode(nodeId);
        // 生成新节点
        if (nodes && nodes.length > 0) {
            nodes.sort((left, right) => this._sortCompare(left.content, right.content));
            const result = this._genChildrenNodes(nodes)
            if (targetNode.children) {
                targetNode.children.push(...result)
            } else {
                targetNode.children = result
            }
        }
        let subNodes = [];
        let collapseEdges = [];
        let queue = [targetNode];
        while (queue.length > 0) {
            let node = queue.pop();
            subNodes.push(node);
            if (node.children && node.children.length > 0) {
                queue = queue.concat(node.children);
            }
        }
        // 先去掉target node做filter
        subNodes = subNodes.filter((item) => {
            if (side) {
                const itemSide = item?.side || item.options?.side
                return item.id !== targetNode.id && itemSide === side
            }
            return item.id !== targetNode.id;
        });
        let tmp = {};
        subNodes.forEach((item) => {
            tmp[item.id] = item;
            item.subCollapsed = true;
        });
        const subNodeIds = subNodes.map(item => item.id)
        if (side) {
            this._sideCollapsedNodes = difference(this._sideCollapsedNodes, subNodeIds)
        }
        collapseEdges = this.edges.filter((item) => {
            let _isCollapsed = false;
            if (item.type === 'endpoint') {
                _isCollapsed = !!tmp[item.sourceNode.id] || !!tmp[item.targetNode.id]
            } else {
                _isCollapsed = !!tmp[item.source.id] || !!tmp[item.target.id];
            }
            if (side) {
                if (item.sourceNode.id === targetNode.id && subNodeIds.includes(item.targetNode.id)) {
                    _isCollapsed = true;
                }
            } else {
                if (item.sourceNode.id === targetNode.id) {
                    _isCollapsed = true;
                }
            }
            return _isCollapsed;
        });
        this.nodes = differenceBy(this.nodes, subNodes, 'id');
        // 传入nodes后，需要通过此配置生成endpoints
        const isNotEventEmit = !(nodes && nodes.length > 0)
        let addNodes = this.addNodes(subNodes, isNotEventEmit);
        this.edges = filter(this.edges, (a) => {
            if (a.type === 'endpoint') {
                return !some(collapseEdges, ((b) => {
                    return a.sourceNode.id === b.sourceNode.id && a.targetNode.id === b.targetNode.id && a.source === b.source && a.target === b.target;
                }));
            } else {
                return !some(collapseEdges, ((b) => {
                    return a.source === b.source && a.target === b.target;
                }));
            }
        });
        let addEdges = this.addEdges(collapseEdges, true);
        subNodes.forEach((item) => {
            delete item.subCollapsed;
        });
        delete targetNode.collapsed;
        collapseEdges.forEach((item) => {
            delete item.collapsed;
        });
        this.redraw();
        this.emit('system.node.expand', {
            target: targetNode,
            nodes: addNodes,
            edges: addEdges
        });
        this.emit('events', {
            type: 'node.expand',
            target: targetNode,
            nodes: addNodes,
            edges: addEdges
        });
    }

    // 拓展根节点折叠单侧功能
    collapseNode(nodeId, side) {
        let collapseNodes = [];
        let collapseEdges = [];
        let targetNode = this.getNode(nodeId);
        if (!side) {
            targetNode.collapsed = true;
            targetNode.options.collapsed = true;
        }
        if (!targetNode) {
            return;
        }
        let queue = [targetNode];
        while (queue.length > 0) {
            let node = queue.pop();
            collapseNodes.push(node);
            if (node.children && node.children.length > 0) {
                queue = queue.concat(node.children);
            }
        }
        // 先去掉target node做filter
        collapseNodes = collapseNodes.filter((item) => {
            if (side) {
                const itemSide = item?.side || item.options?.side
                return item.id !== targetNode.id && itemSide === side
            }
            return item.id !== targetNode.id;
        });
        let tmp = {};
        const collapseNodeIds = collapseNodes.map(node => node.id)
        collapseNodes.forEach((item) => {
            tmp[item.id] = item;
            item.subCollapsed = true;
            item.options.content[this._expansionField] = false
        });
        if (side) {
            const currentCollapsedIds = [...collapseNodes].map(item => item.id)
            this._sideCollapsedNodes.push(...currentCollapsedIds)
        }
        collapseEdges = this.edges.filter((item) => {
            let _isCollapsed = false;
            if (item.type === 'endpoint') {
                _isCollapsed = !!tmp[item.sourceNode.id] || !!tmp[item.targetNode.id]
            } else {
                _isCollapsed = !!tmp[item.source.id] || !!tmp[item.target.id];
            }
            if (side) {
                if (item.sourceNode.id === targetNode.id && collapseNodeIds.includes(item.targetNode.id)) {
                    _isCollapsed = true;
                }
            } else {
                if (item.sourceNode.id === targetNode.id) {
                    _isCollapsed = true;
                }
            }

            if (_isCollapsed) {
                item.collapsed = true;
            }
            return _isCollapsed;
        });
        collapseNodes.unshift(targetNode);

        collapseNodes.forEach((item) => {
            if (item.subCollapsed) {
                item.destroy(true);
            }

            // 重置子节点的collapsed状态
            if (item.id !== nodeId && item.collapsed) {
                delete item.collapsed;
            }
        });
        collapseEdges.forEach((item) => {
            item.destroy(true);
        });

        this.redraw();

        this.emit('system.node.collapse', {
            target: targetNode,
            nodes: collapseNodes,
            edges: collapseEdges
        });
        this.emit('events', {
            type: 'node.collapse',
            target: targetNode,
            nodes: collapseNodes,
            edges: collapseEdges
        });

        return {
            nodes: collapseNodes,
            edges: collapseEdges
        }
    }

    // 支持设置缩放范围
    setZoomConfig(flat, zoomDirection = this._zoomDirection, min = 0.25, max = 5) {
        if (zoomDirection !== undefined) {
            this._zoomDirection = zoomDirection;
        }
        this._zoomCb = (event) => {
            // ctrl+滚轮缩放
            if (!(event.ctrlKey || event.metaKey)) {
                return
            }
            const deltaY = event.deltaY;
            if (this._zoomDirection) {
                this._zoomData -= deltaY * this.theme.zoomGap;
            } else {
                this._zoomData += deltaY * this.theme.zoomGap;
            }

            if (this._zoomData < min) {
                this._zoomData = min;
            } else if (this._zoomData > max) {
                this._zoomData = max;
            }

            const platform = ['webkit', 'moz', 'ms', 'o'];
            const scale = `scale(${this._zoomData})`;
            for (let i = 0; i < platform.length; i++) {
                this.wrapper.style[`${platform[i]}Transform`] = scale;
            }
            this.wrapper.style.transform = scale;
            this._coordinateService._changeCanvasInfo({
                wrapper: this.wrapper,
                girdWrapper: this._guidelineService.dom,
                mouseX: event.clientX,
                mouseY: event.clientY,
                scale: this._zoomData
            });
            this._guidelineService.zoom(this._zoomData);
            this._guidelineService.setOrigin(this._coordinateService.originX, this._coordinateService.originY);
            this.emit('system.canvas.zoom', {
                zoom: this._zoomData
            });
            this.emit('events', {
                type: 'canvas.zoom',
                zoom: this._zoomData
            });
        };

        if (flat) {
            // 双指Mac下缩放正常，Window鼠标滑轮方向相反
            this.root.addEventListener('wheel', this._zoomCb, { passive: true });
        } else {
            this.root.removeEventListener('wheel', this._zoomCb, { passive: true });
        }
    }

    // 处理鼠标 + 快捷键操作
    _mouseEventHandler() {
        this._moveCanvasWheel = (event) => {
            const { wheelDelta, wheelDeltaX, wheelDeltaY, shiftKey, ctrlKey, metaKey } = event
            if (ctrlKey || metaKey) {
                return
            }
            let position = this.getOffset()
            if (shiftKey) {
                position = [position[0] + wheelDelta, position[1]]
            } else {
                position = [position[0] + wheelDeltaX, position[1] + wheelDeltaY]
            }
            const safePos = this._getSafeMovePos(position)
            this.move(safePos)
        }
        this.root.addEventListener('wheel', this._moveCanvasWheel, { passive: true })
    }

    // minmap
    setCustomMinimap(flat = true, options = {}) {
        if (!options.events) {
            options.events = [];
        }

        const updateEvts = [
            'system.canvas.zoom',
            'system.node.delete',
            'system.node.move',
            'system.nodes.add',
            'system.group.delete',
            'system.group.move',
            'system.drag.move',
            'system.canvas.move',
            ...options.events
        ];

        const getNodes = () => {
            return this.nodes.map(node => {
                return {
                    id: node.id,
                    left: node.left,
                    top: node.top,
                    width: node.getWidth(),
                    height: node.getHeight(),
                    group: node.group,
                    minimapActive: get(node, 'options.minimapActive')
                }
            });
        }

        const getGroups = () => {
            return this.groups.map(group => {
                return {
                    id: group.id,
                    left: group.left,
                    top: group.top,
                    width: group.getWidth(),
                    height: group.getHeight(),
                    minimapActive: get(group, 'options.minimapActive')
                }
            });
        }

        const getEdges = () => {
            return this.edges
                .filter(edge => {
                    return (
                        !edge.collapsed &&
                        !(this._sideCollapsedNodes.includes(edge.sourceNode.id) || this._sideCollapsedNodes.includes(edge.targetNode.id))
                    )
                })
                .map(edge => {
                    return {
                        breakPoints: edge._breakPoints,
                    }
                })
        }

        if (flat && !this.minimap) {
            // 替换为定制化minimap
            this.minimap = new CustomMinimap({
                root: this.root,
                move: this.move.bind(this),
                terminal2canvas: this.terminal2canvas.bind(this),
                canvas2terminal: this.canvas2terminal.bind(this),
                nodes: getNodes(),
                groups: getGroups(),
                edges: getEdges(),
                zoom: this.getZoom(),
                offset: this.getOffset(),
                ...options
            });
            this.updateFn = () => {
                this.minimap.update({
                    nodes: getNodes(),
                    groups: getGroups(),
                    zoom: this.getZoom(),
                    offset: this.getOffset(),
                    edges: getEdges(),
                });
            };
            for (let ev of updateEvts) {
                this.on(ev, this.updateFn);
            }
            return;
        }

        if (!this.minimap) {
            return;
        }

        this.minimap.destroy();
        for (let ev of updateEvts) {
            this.off(ev, this.updateFn);
        }

        delete this.minimap;
        delete this.updateFn;
    }

    /**
     * 窗口级鼠标拖拽逻辑见 ./mouseAttach.js（attachMouseDownEvent）；升级 butterfly-dag 时请对照上游合并。
     */
    _attachMouseDownEvent() {
        attachMouseDownEvent.call(this);
    }

    // 获取画布中有内容的区域
    _getNodesBBox() {
        const nodes = this.nodes.filter(node => !this._sideCollapsedNodes.includes(node.id))
        const groups = this.groups

        // 最高节点高度
        let highestHeight = 110
        let lowestHeight = 110
        // 最左边节点宽度
        let firstWidth = 400
        let lastWidth = 400
        let minY = Number.MAX_SAFE_INTEGER
        let maxY = Number.MIN_SAFE_INTEGER
        let minX = Number.MAX_SAFE_INTEGER
        let maxX = Number.MIN_SAFE_INTEGER

        // butterfly 会在 DOM 挂载测量后才回填 node.width/height，测量完成前为 undefined。
        // 直接用会让 node.left + undefined = NaN，导致 max 值停在哨兵值、bbox 变成超大负数。
        // 因此优先取恒定可用的 getWidth()/getHeight()。
        const sizeOf = (node) => {
            const w = typeof node.getWidth === 'function' ? node.getWidth() : node.width
            const h = typeof node.getHeight === 'function' ? node.getHeight() : node.height
            return [Number.isFinite(w) ? w : 0, Number.isFinite(h) ? h : 0]
        }

        const update = (node) => {
            const [w, h] = sizeOf(node)
            if (node.top < minY) {
                minY = node.top
                highestHeight = h
            }
            const bottom = node.top + h
            if (bottom > maxY) {
                maxY = bottom
                lowestHeight = h
            }
            if (node.left < minX) {
                minX = node.left
                firstWidth = w
            }
            const right = node.left + w
            if (right > maxX) {
                maxX = right
                lastWidth = w
            }
        }

        nodes.forEach(update)
        groups.forEach(update)

        return {
            x: minX,
            y: minY,
            width: maxX - minX,
            height: maxY - minY,
            highestHeight,
            lowestHeight,
            firstWidth,
            lastWidth,
        }
    }

    // 限制边界
    _getSafeMovePos(pos) {
        let [posX, posY] = pos
        const { x, y, width, height, highestHeight, lowestHeight, firstWidth, lastWidth } = this._getNodesBBox()
        const rootHeight = this.root.clientHeight
        const rootWidth = this.root.clientWidth
        const containerCenterX = x + width / 2 - rootWidth / 2
        const containerCenterY = y + height / 2 - rootHeight / 2
        const safeLeft = -rootWidth / 2 + lastWidth - width / 2 - containerCenterX
        const safeRight = rootWidth / 2 - firstWidth + width / 2 - containerCenterX
        const safeTop = -rootHeight / 2 + lowestHeight - height / 2 - containerCenterY
        const safeBottom = rootHeight / 2 - highestHeight + height / 2 - containerCenterY
        if (posX <= safeLeft) {
            posX = safeLeft
        } else if (posX >= safeRight) {
            posX = safeRight
        }
        if (posY <= safeTop) {
            posY = safeTop
        } else if (posY >= safeBottom) {
            posY = safeBottom
        }
        // 兜底：任何异常（NaN/超大值）都退回原始位置，绝不把画布甩出可视区
        if (!Number.isFinite(posX)) {
            posX = pos[0]
        }
        if (!Number.isFinite(posY)) {
            posY = pos[1]
        }
        return [posX, posY]
    }

    destroy() {
        if (this._windowMouseListeners) {
            this._windowMouseListeners.forEach(([event, handler]) => {
                window.removeEventListener(event, handler)
            })
            this._windowMouseListeners = []
        }
        if (this._moveCanvasWheel) {
            this.root.removeEventListener('wheel', this._moveCanvasWheel)
            this._moveCanvasWheel = null
        }
        if (this._zoomCb) {
            this.root.removeEventListener('wheel', this._zoomCb)
            this._zoomCb = null
        }
        if (this.minimap) {
            this.setCustomMinimap(false)
        }
    }
}

export default CustomTreeCanvas