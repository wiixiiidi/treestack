/**
 * butterfly-dag@4.3.x TreeCanvas._attachMouseDownEvent 逻辑（窗口级拖拽、连线、组拖拽等）。
 * 通过 `attachMouseDownEvent.call(canvas)` 绑定到 CustomTreeCanvas 实例。
 */
import $ from 'jquery'
import { get, assign, cloneDeep, some, uniqBy, concat } from 'lodash-es'
import { scopeCompareEndpoints } from './scopeCompare.js'

export function attachMouseDownEvent() {
    let canvasOriginPos = {
        x: 0,
        y: 0
    };
    let nodeOriginPos = {
        x: 0,
        y: 0
    };

    let _isActiveEndpoint = false;
    let _activeItems = [];
    let _activeLinkableEndpoint = (target) => {
        if (_isActiveEndpoint) {
            return;
        }
        let _allPoints = this._getAllEndpoints();
        _allPoints.forEach((_point) => {
            if (target === _point || _point.type === 'source' || _point._tmpType === 'source') {
                return;
            }
            if (_point.canLink && _point.canLink(target)) {
                if (_point.linkable) {
                    _point.linkable();
                    _point._linkable = true;
                }
                return;
            }
            if (scopeCompareEndpoints(target.scope, _point.scope)) {
                if (_point.linkable) {
                    _point.linkable();
                    _point._linkable = true;
                }
                _activeItems.push(_point);
                return;
            }
        });
        _isActiveEndpoint = true;
    };
    let _unActiveLinkableEndpoint = () => {
        _isActiveEndpoint = false;
        _activeItems.forEach((item) => {
            item.unLinkable && item.unLinkable();
            item.unHoverLinkable && item.unHoverLinkable();
            item._linkable = false;
        });
        _activeItems = [];
    };


    let _oldFocusPoint = null;
    let _isFocusing = false;
    let _focusLinkableEndpoint = (cx, cy) => {
        if (!_isFocusing) {
            _isFocusing = true;
            setTimeout(() => {
                let _points = this._getAllEndpoints();
                let x = this._coordinateService._terminal2canvas('x', cx);
                let y = this._coordinateService._terminal2canvas('y', cy);
                let _focusPoint = null;
                _points.forEach((_point) => {
                    const _maxX = _point._posLeft + _point._width + (get(_point, 'expandArea.right') || this.theme.endpoint.expandArea.right);
                    const _maxY = _point._posTop + _point._height + (get(_point, 'expandArea.bottom') || this.theme.endpoint.expandArea.bottom);
                    const _minX = _point._posLeft - (get(_point, 'expandArea.left') || this.theme.endpoint.expandArea.left);
                    const _minY = _point._posTop - (get(_point, 'expandArea.top') || this.theme.endpoint.expandArea.top);
                    if (x > _minX && x < _maxX && y > _minY && y < _maxY) {
                        _focusPoint = _point;
                    }
                });
                if (_focusPoint) {
                    if (_focusPoint !== _oldFocusPoint) {
                        _focusPoint.hoverLinkable && _focusPoint.hoverLinkable();
                        _oldFocusPoint = _focusPoint;
                    }
                } else {
                    if (_oldFocusPoint) {
                        _oldFocusPoint.unHoverLinkable && _oldFocusPoint.unHoverLinkable();
                        _oldFocusPoint = null;
                    }
                }
                _isFocusing = false;
            }, 100);
        }
    };

    const _clearDraging = () => {
        this._dragType = null;
        this._dragNode = null;
        this._dragEndpoint = null;
        this._dragGroup = null;
        this._dragPathEdge = null;
        this._dragEdges = [];
        this._mouseMoved = false;
        nodeOriginPos = {
            x: 0,
            y: 0
        };
        canvasOriginPos = {
            x: 0,
            y: 0
        };
        this._autoMoveDir = [];
        this._guidelineService.isActive && this._guidelineService.clearCanvas();
    };

    let _beforeStatus = {
        timer: 0,
        x: 0,
        y: 0
    };

    const mouseDownEvent = (event) => {
        const LEFT_BUTTON = 0;
        this._mouseMoved = false;
        if (event.button !== LEFT_BUTTON) {
            return;
        }

        if (!this.root.contains(event.target)) {
            return
        }

        if (this._isFocusing) {
            return;
        }

        if (!this._dragType && this.moveable) {
            this._dragType = 'canvas:drag';
            _beforeStatus = {
                timer: new Date().getTime(),
                x: this._moveData[0],
                y: this._moveData[1]
            };
        }

        if (this.isSelectMode) {
            this.canvasWrapper.active();
            this._dragType = 'selectCanvas:drag';
            this.canvasWrapper.dom.dispatchEvent(new MouseEvent('mousedown', {
                clientX: event.clientX,
                clientY: event.clientY
            }));
            return;
        }

        canvasOriginPos = {
            x: event.clientX,
            y: event.clientY
        };

        if (this._dragNode && this._dragNode.__type == 'node') {
            $(this._dragNode.dom).css('z-index', (++this._dragNodeZIndex) * 2 - 1);
            get(this._dragNode, 'endpoints').forEach((point) => {
                $(point.dom).css('z-index', this._dragNodeZIndex * 2);
            });
        }
        if (this._dragNode && this._dragNode.__type == 'group') {
            $(this._dragNode.dom).css('z-index', (++this._dragGroupZIndex) * 2 - 1);
            get(this._dragNode, 'endpoints').forEach((point) => {
                $(point.dom).css('z-index', this._dragGroupZIndex * 2);
            });
        }

        this.emit('system.drag.start', {
            dragType: this._dragType,
            dragNode: this._dragNode,
            dragEndpoint: this._dragEndpoint,
            dragEdges: this._dragEdges,
            dragGroup: this._dragGroup,
            position: {
                clientX: event.clientX,
                clientY: event.clientY,
                canvasX: this._coordinateService._terminal2canvas('x', event.clientX),
                canvasY: this._coordinateService._terminal2canvas('y', event.clientY)
            }
        });
        this.emit('events', {
            type: 'drag:start',
            dragType: this._dragType,
            dragNode: this._dragNode,
            dragEndpoint: this._dragEndpoint,
            dragEdges: this._dragEdges,
            dragGroup: this._dragGroup,
            position: {
                clientX: event.clientX,
                clientY: event.clientY,
                canvasX: this._coordinateService._terminal2canvas('x', event.clientX),
                canvasY: this._coordinateService._terminal2canvas('y', event.clientY)
            }
        });
        this._autoMoveDir = [];
    };

    const mouseMoveEvent = (event) => {
        this._mouseMoved = true;
        const LEFT_BUTTON = 0;
        if (event.button !== LEFT_BUTTON) {
            return;
        }
        if (this.theme.isMouseMoveStopPropagation) {
            event.stopPropagation();
        }
        if (this._dragType) {
            const canvasX = this._coordinateService._terminal2canvas('x', event.clientX);
            const canvasY = this._coordinateService._terminal2canvas('y', event.clientY);
            const offsetX = event.clientX - canvasOriginPos.x;
            const offsetY = event.clientY - canvasOriginPos.y;
            if (this._dragType === 'canvas:drag') {
                const originPos = [offsetX + this._moveData[0], offsetY + this._moveData[1]]
                const savePos = this._getSafeMovePos(originPos)
                const diffX = originPos[0] - savePos[0]
                const diffY = originPos[1] - savePos[1]
                this.move(savePos)
                canvasOriginPos = {
                    x: event.clientX + diffX,
                    y: event.clientY + diffY
                }
            } else if (this._dragType === 'node:drag') {
                if (nodeOriginPos.x === 0 && nodeOriginPos.y === 0) {
                    nodeOriginPos = {
                        x: canvasX,
                        y: canvasY
                    };
                    return;
                }
                if (this._dragNode) {
                    let moveNodes = [this._dragNode];
                    const unionKeys = this._findUnion('nodes', this._dragNode);
                    if (unionKeys && unionKeys.length > 0) {
                        unionKeys.forEach((key) => {
                            moveNodes = moveNodes.concat(this._unionData[key].nodes);
                        });
                        moveNodes = uniqBy(moveNodes, 'id');
                    } else {
                        this._rmSystemUnion();
                    }
                    $(this.svg).css('visibility', 'hidden');
                    $(this.wrapper).css('visibility', 'hidden');
                    moveNodes.forEach((node) => {
                        this._moveNode(node, node.left + (canvasX - nodeOriginPos.x), node.top + (canvasY - nodeOriginPos.y));
                        if (this._guidelineService.isActive) {
                            this._guidelineService.draw(node, 'node');
                        }
                    });
                    $(this.svg).css('visibility', 'visible');
                    $(this.wrapper).css('visibility', 'visible');
                    nodeOriginPos = {
                        x: canvasX,
                        y: canvasY
                    };
                    this._hoverGroup(this._dragNode);
                    this.emit('system.node.move', {
                        nodes: moveNodes
                    });
                    this.emit('events', {
                        type: 'node:move',
                        nodes: moveNodes
                    });
                    this._autoMoveCanvas(event.clientX, event.clientY, {
                        type: 'node:drag',
                        nodes: moveNodes
                    }, (gap) => {
                        nodeOriginPos.x += gap[0];
                        nodeOriginPos.y += gap[1];
                    });
                }
            } else if (this._dragType === 'group:drag') {
                if (nodeOriginPos.x === 0 && nodeOriginPos.y === 0) {
                    nodeOriginPos = {
                        x: canvasX,
                        y: canvasY
                    };
                    return;
                }
                if (this._dragNode) {
                    $(this.svg).css('visibility', 'hidden');
                    $(this.wrapper).css('visibility', 'hidden');
                    const group = this._dragNode;
                    this._moveGroup(group, group.left + (canvasX - nodeOriginPos.x), group.top + (canvasY - nodeOriginPos.y));
                    if (this._guidelineService.isActive) {
                        this._guidelineService.draw(group, 'group');
                    }
                    $(this.svg).css('visibility', 'visible');
                    $(this.wrapper).css('visibility', 'visible');
                    nodeOriginPos = {
                        x: canvasX,
                        y: canvasY
                    };
                    this.emit('system.group.move', {
                        group: group
                    });
                    this.emit('events', {
                        type: 'group:move',
                        group: group
                    });
                    this._autoMoveCanvas(event.clientX, event.clientY, {
                        type: 'group:drag',
                        group: group
                    }, (gap) => {
                        nodeOriginPos.x += gap[0];
                        nodeOriginPos.y += gap[1];
                    });
                }
            } else if (this._dragType === 'endpoint:drag') {
                const endX = this._coordinateService._terminal2canvas('x', event.clientX);
                const endY = this._coordinateService._terminal2canvas('y', event.clientY);

                let _isSourceEndpoint = (this._dragEndpoint.type === 'source' || this._dragEndpoint.type === 'onlyConnect' || (!this._dragEndpoint.type && (!this._dragEndpoint._tmpType || this._dragEndpoint._tmpType === 'source')));
                let _isTargetEndpoint = (this._dragEndpoint.type === 'target' || (!this._dragEndpoint.type && this._dragEndpoint._tmpType === 'target')) && this._dragEndpoint.type !== 'onlyConnect';

                if (_isSourceEndpoint && this.linkable) {
                    let unionKeys = this._findUnion('endpoints', this._dragEndpoint);

                    let edges = [];
                    if (!this._dragEdges || this._dragEdges.length === 0) {
                        const EdgeClass = this.theme.edge.Class;
                        let endpoints = [];
                        if (unionKeys && unionKeys.length > 0) {
                            unionKeys.forEach((key) => {
                                endpoints = endpoints.concat(this._unionData[key].endpoints);
                            });
                            endpoints = uniqBy(endpoints, (_point) => { return _point.nodeId + '||' + _point.id });
                        } else {
                            endpoints = [this._dragEndpoint];
                        }
                        endpoints.forEach((point) => {
                            let _sourceNode = point.nodeType === 'node' ? this.getNode(point.nodeId) : this.getGroup(point.nodeId);
                            let _sourceEndpoint = point;
                            let pointObj = {
                                type: 'endpoint',
                                type: this.theme.edge.type,
                                shapeType: this.theme.edge.shapeType,
                                hasRadius: this.theme.edge.hasRadius,
                                orientationLimit: this.theme.endpoint.position,
                                _sourceType: point.nodeType,
                                sourceNode: _sourceNode,
                                sourceEndpoint: _sourceEndpoint,
                                arrow: this.theme.edge.arrow,
                                arrowShapeType: this.theme.edge.arrowShapeType,
                                arrowPosition: this.theme.edge.arrowPosition,
                                arrowOffset: this.theme.edge.arrowOffset,
                                draggable: this.theme.edge.draggable,
                                label: this.theme.edge.label,
                                labelPosition: this.theme.edge.labelPosition,
                                labelOffset: this.theme.edge.labelOffset,
                                labelUpdateInterval: this.theme.edge.labelUpdateInterval,
                                isExpandWidth: this.theme.edge.isExpandWidth
                            };
                            pointObj['options'] = assign({}, pointObj, {
                                sourceNode: _sourceNode.id,
                                sourceEndpoint: _sourceEndpoint.id
                            });
                            let _linkNums = this.edges.filter((_edge) => {
                                return (_edge.sourceEndpoint.nodeId + _edge.sourceEndpoint.id) === (point.nodeId + point.id);
                            }).length + 1;
                            if (_linkNums > point.limitNum) {
                                console.warn(`id为${point.nodeId}的节点下的id为${point.id}锚点限制了${point.limitNum}条连线`);
                                this.emit('system.endpoint.limit', {
                                    endpoint: point
                                });
                                return;
                            }
                            let _newEdge = new EdgeClass(assign(pointObj, {
                                _global: this.global,
                                _on: this.on.bind(this),
                                _emit: this.emit.bind(this),
                            }));
                            _newEdge._init({
                                _coordinateService: this._coordinateService
                            });
                            $(this.svg).append(_newEdge.dom);
                            if (_newEdge.labelDom) {
                                $(this.wrapper).append(_newEdge.labelDom);
                            }
                            if (_newEdge.arrowDom) {
                                $(this.svg).append(_newEdge.arrowDom);
                            }
                            edges.push(_newEdge);
                        });
                        this._dragEdges = edges;
                    } else {
                        edges = this._dragEdges;
                    }

                    $(this.svg).css('visibility', 'hidden');
                    $(this.wrapper).css('visibility', 'hidden');
                    let _targetPoint = {
                        pos: [endX, endY],
                    };
                    edges.forEach((edge) => {
                        let beginX = edge.sourceEndpoint._posLeft + edge.sourceEndpoint._width / 2;
                        let beginY = edge.sourceEndpoint._posTop + edge.sourceEndpoint._height / 2;
                        const _soucePoint = {
                            pos: [beginX, beginY],
                            orientation: edge.sourceEndpoint.orientation
                        };
                        edge.redraw(_soucePoint, _targetPoint);
                    });
                    $(this.svg).css('visibility', 'visible');
                    $(this.wrapper).css('visibility', 'visible');

                    if (this.theme.endpoint.linkableHighlight) {
                        _activeLinkableEndpoint(this._dragEndpoint);
                        _focusLinkableEndpoint(event.clientX, event.clientY);
                    }

                    this._autoMoveCanvas(event.clientX, event.clientY, {
                        type: 'endpoint:drag',
                        edges: edges
                    }, (gap) => {
                        edges.forEach((edge) => {
                            let beginX = edge.sourceEndpoint._posLeft + edge.sourceEndpoint._width / 2;
                            let beginY = edge.sourceEndpoint._posTop + edge.sourceEndpoint._height / 2;
                            const _soucePoint = {
                                pos: [beginX, beginY],
                                orientation: edge.sourceEndpoint.orientation
                            };
                            _targetPoint.pos[0] += gap[0];
                            _targetPoint.pos[1] += gap[1];
                            edge.redraw(_soucePoint, _targetPoint);
                        });
                    });

                    this.emit('system.drag.move', {
                        dragType: this._dragType,
                        pos: [event.clientX, event.clientY],
                        dragNode: this._dragNode,
                        dragEndpoint: this._dragEndpoint,
                        dragEdges: edges
                    });
                    this.emit('events', {
                        type: 'drag:move',
                        dragType: this._dragType,
                        pos: [event.clientX, event.clientY],
                        dragNode: this._dragNode,
                        dragEndpoint: this._dragEndpoint,
                        dragEdges: edges
                    });
                } else if (_isTargetEndpoint && this.disLinkable) {
                    let targetEdge = null;
                    for (let i = this.edges.length - 1; i >= 0; i--) {
                        if (this._dragEndpoint.id === get(this.edges, [i, 'targetEndpoint', 'id']) && this._dragEndpoint.nodeId === get(this.edges, [i, 'targetNode', 'id'])) {
                            targetEdge = this.edges[i];
                            break;
                        }
                    }
                    if (targetEdge && this._dragEdges.length === 0) {
                        targetEdge._isDeletingEdge = true;
                        this._dragEdges = [targetEdge];
                    }

                    if (this._dragEdges.length !== 0) {
                        let edge = this._dragEdges[0];
                        let beginX = edge.sourceEndpoint._posLeft + edge.sourceEndpoint._width / 2;
                        let beginY = edge.sourceEndpoint._posTop + edge.sourceEndpoint._height / 2;
                        const _soucePoint = {
                            pos: [beginX, beginY],
                            orientation: edge.sourceEndpoint.orientation
                        };
                        const _targetPoint = {
                            pos: [endX, endY],
                        };
                        edge.redraw(_soucePoint, _targetPoint);
                    }
                    if (this.theme.endpoint.linkableHighlight) {
                        _activeLinkableEndpoint(this._dragEndpoint);
                        _focusLinkableEndpoint(event.clientX, event.clientY);
                    }
                }
            } else if (this._dragType === 'link:drag') {
                this._dragPathEdge.edge._updatePath(this._dragPathEdge.path, {
                    x: canvasX,
                    y: canvasY
                });
            } else if (this._dragType === 'node:resize') {
                this._dragNode.resize(canvasX, canvasY);
            } else if (this._dragType === 'group:resize') {
                let pos = this._getGroupPos(this._dragGroup);
                let _newWidth = canvasX - pos.left;
                let _newHeight = canvasY - pos.top;

                this._dragGroup.setSize(_newWidth, _newHeight);
            } else if (this._dragType === 'selectCanvas:drag') {
                this._autoMoveCanvas(event.clientX, event.clientY, {
                    type: 'selectCanvas:drag',
                }, ([gapX, gapY]) => {
                    const { startX, startY } = this.canvasWrapper;
                    this.canvasWrapper._changeCanvasInfo({
                        startX: startX - gapX,
                        startY: startY - gapY
                    });
                    this.canvasWrapper.drawRect();
                });
            }
        }
    };

    const mouseEndEvent = (event) => {
        const LEFT_BUTTON = 0;
        if (event.button !== LEFT_BUTTON) {
            return;
        }

        let _unionItems = [];

        _unActiveLinkableEndpoint();
        if (this._dragType === 'endpoint:drag' && this._dragEdges && this._dragEdges.length !== 0) {
            const x = this._coordinateService._terminal2canvas('x', event.clientX);
            const y = this._coordinateService._terminal2canvas('y', event.clientY);

            let _targetEndpoint = null;

            let _nodes = concat(this.nodes, this.groups);
            _nodes.forEach((_node) => {
                if (_node.endpoints) {
                    _node.endpoints.forEach((_point) => {
                        const _maxX = _point._posLeft + _point._width + (get(_point, 'expandArea.right') || this.theme.endpoint.expandArea.right);
                        const _maxY = _point._posTop + _point._height + (get(_point, 'expandArea.bottom') || this.theme.endpoint.expandArea.bottom);
                        const _minX = _point._posLeft - (get(_point, 'expandArea.left') || this.theme.endpoint.expandArea.left);
                        const _minY = _point._posTop - (get(_point, 'expandArea.top') || this.theme.endpoint.expandArea.top);
                        if (x > _minX && x < _maxX && y > _minY && y < _maxY) {
                            _targetEndpoint = _point;
                        }
                    });
                }
            });

            let isDestoryEdges = false;
            if (!_targetEndpoint || _targetEndpoint.type === 'source' || _targetEndpoint._tmpType === 'source') {
                isDestoryEdges = true;
            }

            if (!isDestoryEdges) {
                isDestoryEdges = some(this._dragEdges, (edge) => {
                    return !scopeCompareEndpoints(edge.sourceEndpoint.scope, _targetEndpoint.scope, get(this, 'global.isScopeStrict'));
                });
            }

            if (_targetEndpoint && _targetEndpoint.limitNum !== undefined) {
                let _linkNum = this.edges.filter((_edge) => {
                    if (this._dragEdges[0] !== _edge) {
                        return (_edge.targetEndpoint.nodeId + _edge.targetEndpoint.id) === (_targetEndpoint.nodeId + _targetEndpoint.id);
                    }
                }).length + this._dragEdges.length;
                if (_linkNum > _targetEndpoint.limitNum) {
                    console.warn(`id为${_targetEndpoint.nodeId}的节点下的id为${_targetEndpoint.id}锚点限制了${_targetEndpoint.limitNum}条连线`);
                    this.emit('system.endpoint.limit', {
                        endpoint: _targetEndpoint
                    });
                    isDestoryEdges = true;
                }
            }

            if (_targetEndpoint && !this.theme.endpoint.isAllowLinkInSameNode) {
                this._dragEdges.forEach((_edge) => {
                    if (_edge.sourceEndpoint.nodeId === _targetEndpoint.nodeId) {
                        isDestoryEdges = true;
                        return;
                    }
                });
            }

            if (isDestoryEdges) {
                this._dragEdges.forEach((edge) => {
                    if (edge._isDeletingEdge) {
                        this.removeEdge(edge);
                    } else {
                        edge.destroy(!edge._isDeletingEdge);
                    }
                });
                this._dragEdges.forEach((_rmEdge) => {
                    if (get(_rmEdge, 'sourceEndpoint._tmpType') === 'source') {
                        let isExistEdge = some(this.edges, (edge) => {
                            return _rmEdge.sourceNode.id === edge.sourceNode.id && _rmEdge.sourceEndpoint.id === edge.sourceEndpoint.id;
                        });
                        !isExistEdge && (_rmEdge.sourceEndpoint._tmpType = undefined);
                    }
                    if (get(_rmEdge, 'targetEndpoint._tmpType') === 'target') {
                        let isExistEdge = some(this.edges, (edge) => {
                            return _rmEdge.targetNode.id === edge.targetNode.id && _rmEdge.targetEndpoint.id === edge.targetEndpoint.id;
                        });
                        !isExistEdge && (_rmEdge.targetEndpoint._tmpType = undefined);
                    }
                });
            } else {
                let _delEdges = [];
                let _reconnectInfo = [];

                let _emitEdges = this._dragEdges.filter((edge) => {
                    if (!this.theme.edge.isRepeat) {
                        let _isRepeat = some(this.edges, (_edge) => {
                            let _result = false;
                            if (edge.sourceNode) {
                                if (_edge.type === 'node') {
                                    _result = edge.sourceNode.id === _edge.sourceNode.id;
                                } else {
                                    _result = edge.sourceNode.id === _edge.sourceNode.id && edge.sourceEndpoint.id === _edge.sourceEndpoint.id;
                                }
                            }

                            if (_result && _targetEndpoint.nodeId) {
                                if (_edge.type === 'node') {
                                    _result = _result && (get(edge, 'targetNode.id') === get(_edge, 'targetNode.id'));
                                } else {
                                    _result = _result && (_targetEndpoint.nodeId === get(_edge, 'targetNode.id') && _targetEndpoint.id === get(_edge, 'targetEndpoint.id'));
                                }
                            }

                            if (_result && edge._isDeletingEdge) {
                                _result = false;
                            }

                            return _result;
                        });
                        if (_isRepeat) {
                            console.warn(`id为${edge.sourceEndpoint.id}-${_targetEndpoint.id}的线条连接重复，请检查`);
                            edge.destroy();
                            return false;
                        }
                    }
                    let _preTargetNodeId = get(edge, 'targetNode.id');
                    let _preTargetPointId = get(edge, 'targetEndpoint.id');
                    let _currentTargetNode = _targetEndpoint.nodeType === 'node' ? this.getNode(_targetEndpoint.nodeId) : this.getGroup(_targetEndpoint.nodeId);
                    let _currentTargetEndpoint = _targetEndpoint;
                    if (_preTargetNodeId && _preTargetPointId && `${_preTargetNodeId}||${_preTargetPointId}` !== `${_currentTargetNode.id}||${_currentTargetEndpoint.id}`) {
                        _delEdges.push(cloneDeep(edge));
                        _reconnectInfo.push({
                            edge,
                            preTargetNodeId: _preTargetNodeId,
                            preTargetPointId: _preTargetPointId,
                            currentTargetNodeId: _currentTargetNode.id,
                            currentTargetPointId: _currentTargetEndpoint.id
                        });
                        edge.targetEndpoint.connectedNum -= 1;
                        _targetEndpoint.connectedNum += 1;
                    } else {
                        edge.sourceEndpoint.connectedNum += 1;
                        _targetEndpoint.connectedNum += 1;

                    }
                    edge._create({
                        id: edge.id && !edge._isDeletingEdge ? edge.id : `${edge.sourceEndpoint.id}-${_targetEndpoint.id}`,
                        targetNode: _currentTargetNode,
                        _targetType: _targetEndpoint.nodeType,
                        targetEndpoint: _currentTargetEndpoint,
                        type: 'endpoint'
                    });
                    let _isConnect = edge.isConnect ? edge.isConnect() : true;
                    if (!_isConnect) {
                        console.warn(`id为${edge.sourceEndpoint.id}-${_targetEndpoint.id}的线条无法连接，请检查`);
                        edge.destroy();
                        return false;
                    }

                    if (edge._isDeletingEdge) {
                        delete edge._isDeletingEdge;
                    } else {
                        edge.mounted && edge.mounted();
                        this.edges.push(edge);
                    }

                    if (edge.type === 'endpoint' && !get(edge, 'sourceEndpoint.type') && !get(edge, 'sourceEndpoint._tmpType')) {
                        edge.sourceEndpoint._tmpType = 'source';
                    }
                    if (edge.type === 'endpoint' && !get(edge, 'targetEndpoint.type') && !get(edge, 'targetEndpoint._tmpType')) {
                        edge.targetEndpoint._tmpType = 'target';
                    }

                    if (_preTargetNodeId && _preTargetPointId && `${_preTargetNodeId}||${_preTargetPointId}` === `${_currentTargetNode.id}||${_currentTargetEndpoint.id}`) {
                        return false;
                    }

                    return edge;
                });

                if (_delEdges.length !== 0 && _emitEdges.length !== 0) {
                    this.pushActionQueue({
                        type: 'system:reconnectEdges',
                        data: {
                            delLinks: _delEdges,
                            addLinks: _emitEdges,
                            info: _reconnectInfo
                        }
                    });
                    this.emit('system.link.reconnect', {
                        delLinks: _delEdges,
                        addLinks: _emitEdges,
                        info: _reconnectInfo
                    });
                    this.emit('events', {
                        type: 'link:reconnect',
                        delLinks: _delEdges,
                        addLinks: _emitEdges,
                        info: _reconnectInfo
                    });
                } else {
                    if (_delEdges.length !== 0) {
                        _delEdges.forEach((_edge) => {
                            this.pushActionQueue({
                                type: 'system:removeEdges',
                                data: _delEdges
                            });
                            this.emit('system.link.delete', {
                                link: _edge
                            });
                            this.emit('events', {
                                type: 'link:delete',
                                link: _edge
                            });
                        });
                    }
                    if (_emitEdges.length !== 0) {
                        this.pushActionQueue({
                            type: 'system:addEdges',
                            data: this._dragEdges
                        });
                        this.emit('system.link.connect', {
                            links: this._dragEdges
                        });
                        this.emit('events', {
                            type: 'link:connect',
                            links: this._dragEdges
                        });
                    }
                }
            }
        }

        if ((this._dragType === 'node:drag' || this._dragType === 'group:drag') && this._dragNode) {

            let _dragType = this._dragType === 'node:drag' ? 'node' : 'group';
            let _dragItem = this._dragNode;

            let _handleDragItem = (dragItem) => {
                let sourceGroup = null;
                let targetGroup = null;
                let _itemLeft = dragItem.left;
                let _itemRight = dragItem.left + dragItem.getWidth();
                let _itemTop = dragItem.top;
                let _itemBottom = dragItem.top + dragItem.getHeight();

                if (dragItem.group) {
                    const _rootGroup = this.getGroup(dragItem.group);
                    sourceGroup = _rootGroup;

                    let tmpItem = dragItem;
                    while (tmpItem.group) {
                        let _tmpGroup = this.getGroup(tmpItem.group);
                        let _groupLeft = _tmpGroup.left;
                        let _groupTop = _tmpGroup.top;
                        _itemLeft += _groupLeft;
                        _itemTop += _groupTop;
                        _itemRight += _groupLeft;
                        _itemBottom += _groupTop;
                        tmpItem = _tmpGroup;
                    }
                }

                this._hoverGroup(_dragItem);

                if (!targetGroup) {
                    targetGroup = this._findGroupByCoordinates(dragItem, _itemLeft, _itemTop, _itemRight, _itemBottom);
                }

                let neighborEdges = [];

                if (sourceGroup) {
                    if (sourceGroup !== targetGroup) {
                        const rmResult = _dragType === 'node' ? this.removeNode(_dragItem.id, true, true) : this.removeGroup(_dragItem.id, true);
                        const rmTarget = _dragType === 'node' ? rmResult.nodes[0] : rmResult.group;
                        neighborEdges = rmResult.edges;
                        const rmTargetData = {
                            top: _itemTop,
                            left: _itemLeft,
                            dom: rmTarget.dom,
                            _isDeleteGroup: true
                        };

                        let step = this.actionQueue[this.actionQueueIndex];
                        if (step && step.type === 'system:moveNodes') {
                            step.data._isDraging = true;
                        }
                        this.pushActionQueue({
                            type: 'system:groupRemoveMembers',
                            data: {
                                group: sourceGroup,
                                nodes: _dragType === 'node' ? [rmTarget] : [],
                                groups: _dragType === 'group' ? [rmTarget] : [],
                                _isDraging: true
                            }
                        })
                        this.emit('events', {
                            type: 'system.group.removeMembers',
                            group: sourceGroup,
                            nodes: _dragType === 'node' ? [rmTarget] : [],
                            groups: _dragType === 'group' ? [rmTarget] : []
                        });
                        this.emit('system.group.removeMembers', {
                            group: sourceGroup,
                            nodes: _dragType === 'node' ? [rmTarget] : [],
                            groups: _dragType === 'group' ? [rmTarget] : []
                        });

                        if (targetGroup) {
                            if (scopeCompareEndpoints(_dragItem.scope, targetGroup.scope, get(this, 'global.isScopeStrict'))) {
                                let _tmpGroup = targetGroup;
                                while (_tmpGroup) {
                                    rmTargetData.top -= _tmpGroup.top;
                                    rmTargetData.left -= _tmpGroup.left;
                                    _tmpGroup = this.getGroup(_tmpGroup.group);
                                }
                                rmTargetData.group = targetGroup.id;
                                rmTargetData._isDeleteGroup = false;
                                targetGroup.nodes.push(rmTarget);
                                this.popActionQueue();
                                this.pushActionQueue({
                                    type: 'system:groupAddMembers',
                                    data: {
                                        sourceGroup: sourceGroup,
                                        targetGroup: targetGroup,
                                        nodes: _dragType === 'node' ? [rmTarget] : [],
                                        groups: _dragType === 'group' ? [rmTarget] : [],
                                        _isDraging: true
                                    }
                                });
                                this.emit('events', {
                                    type: 'system.group.addMembers',
                                    nodes: _dragType === 'node' ? [rmTarget] : [],
                                    groups: _dragType === 'group' ? [rmTarget] : [],
                                    group: targetGroup
                                });
                                this.emit('system.group.addMembers', {
                                    nodes: _dragType === 'node' ? [rmTarget] : [],
                                    groups: _dragType === 'group' ? [rmTarget] : [],
                                    group: targetGroup
                                });
                                this._clearHoverGroup(targetGroup);
                            } else {
                                console.warn(`nodeId为${this._dragNode.id}的节点和groupId${targetGroup.id}的节点组scope值不符，无法加入`);
                            }
                        }
                        rmTarget._init(rmTargetData);
                        if (_dragType === 'node') {
                            this.addNode(rmTarget, true);
                        } else {
                            this.addGroup(rmTarget, rmResult.groups.concat(rmResult.nodes), {
                                notResize: true,
                                notAdaptorPos: true
                            }, true);
                            rmResult.edges.length > 0 && this.addEdges(rmResult.edges, true);
                        }
                    }
                } else {
                    if (targetGroup) {
                        if (scopeCompareEndpoints(_dragItem.scope, targetGroup.scope, get(this, 'global.isScopeStrict'))) {
                            const rmResult = _dragType === 'node' ? this.removeNode(_dragItem.id, true, true) : this.removeGroup(_dragItem.id, true);
                            const rmTarget = _dragType === 'node' ? rmResult.nodes[0] : rmResult.group;
                            neighborEdges = rmResult.edges;
                            const targetGroupPos = this._getGroupPos(targetGroup);
                            rmTarget._init({
                                top: _itemTop - targetGroupPos.top,
                                left: _itemLeft - targetGroupPos.left,
                                dom: rmTarget.dom,
                                group: targetGroup.id
                            });
                            if (_dragType === 'node') {
                                this.addNode(rmTarget, true);
                            } else {
                                this.addGroup(rmTarget, rmResult.groups.concat(rmResult.nodes), {
                                    notResize: true,
                                    notAdaptorPos: true,
                                    posType: 'absolute'
                                }, true);
                                rmResult.edges.length > 0 && this.addEdges(rmResult.edges, true);
                            }
                            let step = this.actionQueue[this.actionQueueIndex];
                            if (step && step.type === 'system:moveNodes') {
                                step.data._isDraging = true;
                            }
                            this.pushActionQueue({
                                type: 'system:groupAddMembers',
                                data: {
                                    sourceGroup: undefined,
                                    targetGroup: targetGroup,
                                    nodes: _dragType === 'node' ? [rmTarget] : [],
                                    groups: _dragType === 'group' ? [rmTarget] : [],
                                    _isDraging: true
                                }
                            });
                            this.emit('events', {
                                type: 'system.group.addMembers',
                                nodes: _dragType === 'node' ? [rmTarget] : [],
                                groups: _dragType === 'group' ? [rmTarget] : [],
                                group: targetGroup
                            });
                            this.emit('system.group.addMembers', {
                                nodes: _dragType === 'node' ? [rmTarget] : [],
                                groups: _dragType === 'group' ? [rmTarget] : [],
                                group: targetGroup
                            });

                            this._clearHoverGroup(targetGroup);
                        } else {
                            console.warn(`nodeId为${this._dragNode.id}的节点和groupId${targetGroup.id}的节点组scope值不符，无法加入`);
                        }
                    }
                }
                neighborEdges.forEach((item) => {
                    item.redraw();
                });
                _dragItem.endpoints.forEach((item) => {
                    item.updatePos && item.updatePos();
                });
                _dragItem._isMoving = false;
            }

            let moveItems = [_dragItem];
            const unionKeys = this._findUnion(`${_dragType}s`, _dragItem);
            if (unionKeys && unionKeys.length > 0) {
                unionKeys.forEach((key) => {
                    moveItems = moveItems.concat(this._unionData[key][`${_dragType}s`]);
                });
                moveItems = uniqBy(moveItems, 'id');
            }
            moveItems.forEach((item) => {
                _handleDragItem(item);
            });
            _unionItems = moveItems;
            this._rmSystemUnion();
        }
        if (this._dragType === 'group:resize' && this._dragGroup) {
            this.emit('events', {
                type: 'system.group.resize',
                group: this._dragGroup
            });
            this.emit('system.group.resize', {
                group: this._dragGroup
            });
        }

        if (!this.isSelectMode && this._dragType === 'canvas:drag') {
            let _currentStatus = {
                timer: new Date().getTime(),
                x: this._moveData[0],
                y: this._moveData[1]
            }
            if (_currentStatus.timer - _beforeStatus.timer < 300 || (Math.abs(_beforeStatus.x - _currentStatus.x) < 20 && Math.abs(_beforeStatus.y - _currentStatus.y) < 20)) {
                this.emit('system.canvas.click');
                this.emit('events', {
                    type: 'canvas:click'
                });
            }
        }

        if (this._mouseMoved && (this._dragType === 'node:drag' || this._dragType === 'group:drag')) {
            this.pushActionQueue({
                type: '_system:dragNodeEnd'
            });
        }

        this.emit('system.drag.end', {
            dragType: this._dragType,
            dragNode: this._dragNode,
            dragEndpoint: this._dragEndpoint,
            dragEdges: this._dragEdges,
            dragGroup: this._dragGroup,
            unionItems: _unionItems
        });
        this.emit('events', {
            type: 'drag:end',
            dragType: this._dragType,
            dragNode: this._dragNode,
            dragEndpoint: this._dragEndpoint,
            dragEdges: this._dragEdges,
            dragGroup: this._dragGroup,
            unionItems: _unionItems
        });

        _clearDraging();

    };

    const mouseLeaveEvent = () => {
        if (this._dragEdges && this._dragEdges.length > 0) {
            this._dragEdges.forEach((edge) => {
                if (edge._isDeletingEdge) {
                    this.removeEdge(edge);
                } else {
                    edge.destroy(!edge._isDeletingEdge);
                }
            });
            this.emit('system.drag.mouseleave', {
                edges: this._dragEdges
            });
            this.emit('events', {
                type: 'drag:mouseleave',
                edges: this._dragEdges
            });
        }
        _clearDraging();
    }

    const mouseLeaveWrapper = (e) => {
        let toDom = e.toElement;
        if (!toDom) {
            return;
        }
        let toDomClassName = get(toDom, 'className');
        if (toDomClassName && (typeof toDomClassName === 'string') && toDomClassName.indexOf('butterfly-tooltip') === -1) {
            mouseLeaveEvent();
        }
    };

    window.addEventListener('mousedown', mouseDownEvent);
    window.addEventListener('mousemove', mouseMoveEvent);
    window.addEventListener('mouseup', mouseEndEvent);
    window.addEventListener('mouseleave', mouseLeaveWrapper);

    this._windowMouseListeners = [
        ['mousedown', mouseDownEvent],
        ['mousemove', mouseMoveEvent],
        ['mouseup', mouseEndEvent],
        ['mouseleave', mouseLeaveWrapper],
    ];
}

export function detachMouseDownEvent() {
    if (!this._windowMouseListeners) {
        return
    }
    this._windowMouseListeners.forEach(([event, handler]) => {
        window.removeEventListener(event, handler)
    })
    this._windowMouseListeners = []
}
