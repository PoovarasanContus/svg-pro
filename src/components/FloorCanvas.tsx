import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
  type WheelEvent,
} from 'react';
import { TOOL_ITEMS } from '../constants/tools';
import type {
  CanvasConfig,
  FloorElement,
  LayerConfig,
  Point,
  ToolType,
} from '../types/editor';
import { createDefaultElement, getElementCenter } from '../utils/elements';
import { SelectionOverlay, type HandleKind } from './SelectionOverlay';
import { SvgElementRenderer } from './SvgElementRenderer';

interface FloorCanvasProps {
  config: CanvasConfig;
  layers: LayerConfig[];
  elements: FloorElement[];
  selectedIds: string[];
  activeTool: ToolType;
  backgroundImageUrl?: string | null;
  bgOpacity?: number;
  bgScale?: number;
  bgOffset?: Point;
  zoom: number;
  pan: Point;
  onZoomChange: (nextZoom: number) => void;
  onPanChange: (nextPan: Point) => void;
  onAddElement: (element: FloorElement) => void;
  onPreviewElements: (updater: (prev: FloorElement[]) => FloorElement[]) => void;
  onCommitSnapshot: (beforeDrag: FloorElement[]) => void;
  onSelectIds: (ids: string[]) => void;
  onSelectTool: (tool: ToolType) => void;
}

type DragDrawState =
  | { kind: 'rect'; start: Point; current: Point }
  | { kind: 'line'; start: Point; current: Point }
  | { kind: 'marquee'; start: Point; current: Point };

export function FloorCanvas({
  config,
  layers,
  elements,
  selectedIds,
  activeTool,
  backgroundImageUrl,
  bgOpacity = 0.75,
  bgScale = 1,
  bgOffset = { x: 0, y: 0 },
  zoom,
  pan,
  onZoomChange,
  onPanChange,
  onAddElement,
  onPreviewElements,
  onCommitSnapshot,
  onSelectIds,
  onSelectTool,
}: FloorCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [cursorMeters, setCursorMeters] = useState<Point | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [polyPoints, setPolyPoints] = useState<Point[]>([]);
  const [dragDraw, setDragDraw] = useState<DragDrawState | null>(null);

  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    pan: Point;
  } | null>(null);

  const moveStateRef = useRef<{
    startCursor: Point;
    beforeSnapshot: FloorElement[];
    origPositions: Map<string, Point>;
  } | null>(null);

  const handleDragRef = useRef<{
    elementId: string;
    handle: HandleKind;
    beforeSnapshot: FloorElement[];
    origElement: FloorElement;
  } | null>(null);

  const ppm = config.pixelsPerMeter;
  const widthPx = config.widthMeters * ppm;
  const heightPx = config.heightMeters * ppm;
  const minorGridPx = config.gridStepMeters * ppm;
  const majorGridPx = Math.max(minorGridPx, 5 * ppm);

  const activeToolInfo = TOOL_ITEMS.find((t) => t.id === activeTool);
  const layerMap = new Map(layers.map((l) => [l.id, l]));

  const snapValue = (v: number): number => {
    if (!config.snapToGrid) return Math.round(v * 100) / 100;
    const step = config.gridStepMeters;
    return Math.round(v / step) * step;
  };

  const clientToMeters = (
    clientX: number,
    clientY: number,
    snap = true,
  ): Point | null => {
    const el = containerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const rawX = (clientX - rect.left - pan.x) / (zoom * ppm);
    const rawY = (clientY - rect.top - pan.y) / (zoom * ppm);
    if (!snap) {
      return { x: rawX, y: rawY };
    }
    return {
      x: snapValue(rawX),
      y: snapValue(rawY),
    };
  };

  const finishPolygon = (pointsToSave: Point[]) => {
    if (
      pointsToSave.length < 3 ||
      (activeTool !== 'custom-shape' && activeTool !== 'floor-outline')
    ) {
      setPolyPoints([]);
      return;
    }

    const origin = pointsToSave[0];
    const relPoints = pointsToSave.map((p) => ({
      x: +(p.x - origin.x).toFixed(3),
      y: +(p.y - origin.y).toFixed(3),
    }));

    const base = createDefaultElement(activeTool, origin.x, origin.y);
    if (base.type === 'custom-shape' || base.type === 'floor-outline') {
      onAddElement({
        ...base,
        x: origin.x,
        y: origin.y,
        points: relPoints,
      });
    }
    setPolyPoints([]);
    onSelectTool('select');
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPolyPoints([]);
        setDragDraw(null);
      } else if (e.key === 'Enter' && polyPoints.length >= 3) {
        finishPolygon(polyPoints);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  useEffect(() => {
    setPolyPoints([]);
    setDragDraw(null);
  }, [activeTool]);

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const nextZoom = Math.min(4, Math.max(0.25, zoom * factor));
    const scaleRatio = nextZoom / zoom;

    onPanChange({
      x: mouseX - (mouseX - pan.x) * scaleRatio,
      y: mouseY - (mouseY - pan.y) * scaleRatio,
    });
    onZoomChange(nextZoom);
  };

  const handleCanvasMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      setIsPanning(true);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        pan: { ...pan },
      };
      return;
    }

    if (e.button !== 0) return;
    const pt = clientToMeters(e.clientX, e.clientY);
    if (!pt) return;

    if (activeTool === 'select') {
      if (!e.shiftKey) {
        onSelectIds([]);
      }
      const rawPt = clientToMeters(e.clientX, e.clientY, false);
      if (rawPt) {
        setDragDraw({ kind: 'marquee', start: rawPt, current: rawPt });
      }
      return;
    }

    if (activeTool === 'custom-shape' || activeTool === 'floor-outline') {
      if (polyPoints.length >= 3) {
        const first = polyPoints[0];
        const dist = Math.hypot(pt.x - first.x, pt.y - first.y);
        if (dist <= Math.max(0.75, config.gridStepMeters)) {
          finishPolygon(polyPoints);
          return;
        }
      }
      setPolyPoints((prev) => [...prev, pt]);
      return;
    }

    if (activeTool === 'rect-room') {
      setDragDraw({ kind: 'rect', start: pt, current: pt });
      return;
    }

    if (activeTool === 'wall-line') {
      setDragDraw({ kind: 'line', start: pt, current: pt });
      return;
    }

    const created = createDefaultElement(activeTool, pt.x, pt.y);
    onAddElement(created);
  };

  const handleElementMouseDown = (
    e: MouseEvent<SVGGElement>,
    element: FloorElement,
  ) => {
    if (activeTool !== 'select' || e.altKey || e.button !== 0) return;
    e.stopPropagation();

    const layer = layerMap.get(element.layer);
    if (layer?.locked || element.locked) return;

    let nextSelected: string[];
    if (e.shiftKey) {
      nextSelected = selectedIds.includes(element.id)
        ? selectedIds.filter((id) => id !== element.id)
        : [...selectedIds, element.id];
      onSelectIds(nextSelected);
    } else if (!selectedIds.includes(element.id)) {
      nextSelected = [element.id];
      onSelectIds(nextSelected);
    } else {
      nextSelected = selectedIds;
    }

    const pt = clientToMeters(e.clientX, e.clientY);
    if (!pt) return;

    const origPositions = new Map<string, Point>();
    for (const el of elements) {
      if (nextSelected.includes(el.id)) {
        origPositions.set(el.id, { x: el.x, y: el.y });
      }
    }

    moveStateRef.current = {
      startCursor: pt,
      beforeSnapshot: elements,
      origPositions,
    };
  };

  const handleStartHandle = (
    _e: MouseEvent<SVGElement>,
    element: FloorElement,
    handle: HandleKind,
  ) => {
    handleDragRef.current = {
      elementId: element.id,
      handle,
      beforeSnapshot: elements,
      origElement: element,
    };
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (isPanning && panStartRef.current) {
      const dx = e.clientX - panStartRef.current.clientX;
      const dy = e.clientY - panStartRef.current.clientY;
      onPanChange({
        x: panStartRef.current.pan.x + dx,
        y: panStartRef.current.pan.y + dy,
      });
      return;
    }

    const pt = clientToMeters(e.clientX, e.clientY);
    const rawPt = clientToMeters(e.clientX, e.clientY, false);
    setCursorMeters(pt);
    if (!pt || !rawPt) return;

    if (handleDragRef.current) {
      const { elementId, handle, origElement } = handleDragRef.current;
      const center = getElementCenter(origElement);

      onPreviewElements((prev) =>
        prev.map((el) => {
          if (el.id !== elementId) return el;

          if (handle.type === 'rotate') {
            const angleRad = Math.atan2(rawPt.y - center.y, rawPt.x - center.x);
            let deg = (angleRad * 180) / Math.PI + 90;
            if (deg > 180) deg -= 360;
            if (e.shiftKey) {
              deg = Math.round(deg / 15) * 15;
            }
            return { ...el, rotation: Math.round(deg) };
          }

          if (el.type === 'rect-room' && origElement.type === 'rect-room') {
            if (handle.type === 'rect-se') {
              return {
                ...el,
                width: Math.max(0.5, pt.x - origElement.x),
                height: Math.max(0.5, pt.y - origElement.y),
              };
            }
            if (handle.type === 'rect-nw') {
              const right = origElement.x + origElement.width;
              const bottom = origElement.y + origElement.height;
              const nx = Math.min(pt.x, right - 0.5);
              const ny = Math.min(pt.y, bottom - 0.5);
              return { ...el, x: nx, y: ny, width: right - nx, height: bottom - ny };
            }
            if (handle.type === 'rect-ne') {
              const bottom = origElement.y + origElement.height;
              const ny = Math.min(pt.y, bottom - 0.5);
              return {
                ...el,
                y: ny,
                width: Math.max(0.5, pt.x - origElement.x),
                height: bottom - ny,
              };
            }
            if (handle.type === 'rect-sw') {
              const right = origElement.x + origElement.width;
              const nx = Math.min(pt.x, right - 0.5);
              return {
                ...el,
                x: nx,
                width: right - nx,
                height: Math.max(0.5, pt.y - origElement.y),
              };
            }
          }

          if (el.type === 'hex-room' && handle.type === 'hex-radius') {
            const dist = Math.max(0.5, Math.hypot(pt.x - el.x, pt.y - el.y));
            return { ...el, radius: +dist.toFixed(2) };
          }

          if (el.type === 'linear-light' && handle.type === 'linear-end') {
            const dist = Math.max(0.5, Math.hypot(pt.x - el.x, pt.y - el.y) * 2);
            return { ...el, length: +dist.toFixed(2) };
          }

          if (el.type === 'door' && handle.type === 'door-end') {
            const dist = Math.max(0.5, Math.hypot(pt.x - el.x, pt.y - el.y));
            return { ...el, width: +dist.toFixed(2) };
          }

          if (el.type === 'wall-line' && origElement.type === 'wall-line') {
            if (handle.type === 'line-end') {
              return { ...el, dx: pt.x - el.x, dy: pt.y - el.y };
            }
            if (handle.type === 'line-start') {
              const endX = origElement.x + origElement.dx;
              const endY = origElement.y + origElement.dy;
              return { ...el, x: pt.x, y: pt.y, dx: endX - pt.x, dy: endY - pt.y };
            }
          }

          if (el.type === 'point-light' && handle.type === 'point-radius') {
            const dist = Math.max(0.15, Math.hypot(rawPt.x - el.x, rawPt.y - el.y));
            return { ...el, radius: +dist.toFixed(2) };
          }

          if (
            (el.type === 'custom-shape' || el.type === 'floor-outline') &&
            (origElement.type === 'custom-shape' ||
              origElement.type === 'floor-outline')
          ) {
            if (handle.type === 'poly-vertex') {
              const nextPts = el.points.map((p, idx) =>
                idx === handle.index ? { x: pt.x - el.x, y: pt.y - el.y } : p,
              );
              return { ...el, points: nextPts };
            }

            if (
              handle.type === 'poly-se' ||
              handle.type === 'poly-nw' ||
              handle.type === 'poly-ne' ||
              handle.type === 'poly-sw'
            ) {
              const xs = origElement.points.map((p) => origElement.x + p.x);
              const ys = origElement.points.map((p) => origElement.y + p.y);
              const minX = Math.min(...xs);
              const maxX = Math.max(...xs);
              const minY = Math.min(...ys);
              const maxY = Math.max(...ys);
              const origW = Math.max(0.1, maxX - minX);
              const origH = Math.max(0.1, maxY - minY);

              let newMinX = minX;
              let newMaxX = maxX;
              let newMinY = minY;
              let newMaxY = maxY;

              if (handle.type === 'poly-se' || handle.type === 'poly-ne') {
                newMaxX = Math.max(minX + 0.3, pt.x);
              }
              if (handle.type === 'poly-sw' || handle.type === 'poly-nw') {
                newMinX = Math.min(maxX - 0.3, pt.x);
              }
              if (handle.type === 'poly-se' || handle.type === 'poly-sw') {
                newMaxY = Math.max(minY + 0.3, pt.y);
              }
              if (handle.type === 'poly-ne' || handle.type === 'poly-nw') {
                newMinY = Math.min(maxY - 0.3, pt.y);
              }

              const sx = (newMaxX - newMinX) / origW;
              const sy = (newMaxY - newMinY) / origH;

              const scaledPts = origElement.points.map((p) => {
                const absX = origElement.x + p.x;
                const absY = origElement.y + p.y;
                const nx = newMinX + (absX - minX) * sx;
                const ny = newMinY + (absY - minY) * sy;
                return {
                  x: +(nx - origElement.x).toFixed(3),
                  y: +(ny - origElement.y).toFixed(3),
                };
              });
              return { ...el, points: scaledPts };
            }
          }

          return el;
        }),
      );
      return;
    }

    if (moveStateRef.current) {
      const { startCursor, origPositions } = moveStateRef.current;
      const dx = pt.x - startCursor.x;
      const dy = pt.y - startCursor.y;
      onPreviewElements((prev) =>
        prev.map((el) => {
          const orig = origPositions.get(el.id);
          if (!orig) return el;
          return {
            ...el,
            x: snapValue(orig.x + dx),
            y: snapValue(orig.y + dy),
          };
        }),
      );
      return;
    }

    if (dragDraw) {
      const nextPt = dragDraw.kind === 'marquee' ? rawPt : pt;
      setDragDraw((prev) => (prev ? { ...prev, current: nextPt } : null));
    }
  };

  const handleMouseUp = () => {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
    }

    if (handleDragRef.current) {
      onCommitSnapshot(handleDragRef.current.beforeSnapshot);
      handleDragRef.current = null;
    }

    if (moveStateRef.current) {
      onCommitSnapshot(moveStateRef.current.beforeSnapshot);
      moveStateRef.current = null;
    }

    if (dragDraw) {
      const { kind, start, current } = dragDraw;
      if (kind === 'marquee') {
        const minX = Math.min(start.x, current.x);
        const maxX = Math.max(start.x, current.x);
        const minY = Math.min(start.y, current.y);
        const maxY = Math.max(start.y, current.y);
        if (maxX - minX > 0.25 || maxY - minY > 0.25) {
          const hits = elements
            .filter((el) => {
              const layer = layerMap.get(el.layer);
              if (layer && (!layer.visible || layer.locked)) return false;
              const c = getElementCenter(el);
              return c.x >= minX && c.x <= maxX && c.y >= minY && c.y <= maxY;
            })
            .map((el) => el.id);
          onSelectIds(hits);
        }
      } else if (kind === 'rect' && activeTool === 'rect-room') {
        const w = Math.abs(current.x - start.x);
        const h = Math.abs(current.y - start.y);
        if (w >= 0.5 && h >= 0.5) {
          const base = createDefaultElement('rect-room', 0, 0);
          if (base.type === 'rect-room') {
            onAddElement({
              ...base,
              x: Math.min(start.x, current.x),
              y: Math.min(start.y, current.y),
              width: w,
              height: h,
            });
          }
        } else {
          onAddElement(createDefaultElement('rect-room', start.x, start.y));
        }
      } else if (kind === 'line' && activeTool === 'wall-line') {
        const dx = current.x - start.x;
        const dy = current.y - start.y;
        if (Math.hypot(dx, dy) >= 0.5) {
          const base = createDefaultElement('wall-line', start.x, start.y);
          if (base.type === 'wall-line') {
            onAddElement({ ...base, x: start.x, y: start.y, dx, dy });
          }
        } else {
          onAddElement(createDefaultElement('wall-line', start.x, start.y));
        }
      }
      setDragDraw(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const tool = e.dataTransfer.getData('application/svg-pro-tool') as ToolType;
    if (!tool || tool === 'select') return;
    const pt = clientToMeters(e.clientX, e.clientY);
    if (!pt) return;
    const created = createDefaultElement(tool, pt.x, pt.y);
    onAddElement(created);
    onSelectTool('select');
  };

  const layerOrder = ['zones', 'floor', 'lighting', 'labels'];
  const sortedElements = [...elements].sort(
    (a, b) => layerOrder.indexOf(a.layer) - layerOrder.indexOf(b.layer),
  );

  const selectedElements = elements.filter((el) => selectedIds.includes(el.id));

  return (
    <main
      ref={containerRef}
      onWheel={handleWheel}
      onMouseDown={handleCanvasMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDoubleClick={() => {
        if (polyPoints.length >= 3) {
          finishPolygon(polyPoints);
        }
      }}
      onMouseLeave={() => {
        setCursorMeters(null);
        if (isPanning) {
          setIsPanning(false);
          panStartRef.current = null;
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }}
      onDrop={handleDrop}
      className={`relative flex-1 overflow-hidden bg-slate-200/75 select-none ${
        isPanning
          ? 'cursor-grabbing'
          : activeTool === 'select'
            ? 'cursor-default'
            : 'cursor-crosshair'
      }`}
    >
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
        className="absolute top-0 left-0"
      >
        <div className="rounded-xs bg-white p-1 shadow-md ring-1 ring-slate-300">
          <svg
            width={widthPx}
            height={heightPx}
            viewBox={`0 0 ${widthPx} ${heightPx}`}
            className="block border-2 border-slate-800 bg-white"
          >
            <defs>
              <pattern
                id="grid-minor"
                width={minorGridPx}
                height={minorGridPx}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d={`M ${minorGridPx} 0 L 0 0 0 ${minorGridPx}`}
                  fill="none"
                  stroke="#eef2f7"
                  strokeWidth="1"
                />
              </pattern>
              <pattern
                id="grid-major"
                width={majorGridPx}
                height={majorGridPx}
                patternUnits="userSpaceOnUse"
              >
                <rect
                  width={majorGridPx}
                  height={majorGridPx}
                  fill="url(#grid-minor)"
                />
                <path
                  d={`M ${majorGridPx} 0 L 0 0 0 ${majorGridPx}`}
                  fill="none"
                  stroke="#dde4ee"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            {config.showGrid && (
              <rect
                width={widthPx}
                height={heightPx}
                fill="url(#grid-major)"
                pointerEvents="none"
              />
            )}

            {backgroundImageUrl && (
              <image
                href={backgroundImageUrl}
                x={bgOffset.x * ppm}
                y={bgOffset.y * ppm}
                width={widthPx * bgScale}
                height={heightPx * bgScale}
                preserveAspectRatio="xMidYMid meet"
                opacity={bgOpacity}
                pointerEvents="none"
              />
            )}

            {sortedElements.map((el) => {
              const layer = layerMap.get(el.layer);
              if (layer && !layer.visible) return null;
              if (el.visible === false) return null;
              return (
                <SvgElementRenderer
                  key={el.id}
                  element={el}
                  ppm={ppm}
                  isSelected={selectedIds.includes(el.id)}
                  isLocked={Boolean(layer?.locked || el.locked)}
                  onMouseDown={handleElementMouseDown}
                />
              );
            })}

            {/* Transform / Resize / Rotate / Vertex Handles */}
            <SelectionOverlay
              elements={selectedElements}
              ppm={ppm}
              onStartHandle={handleStartHandle}
            />

            {/* Marquee Selection Box */}
            {dragDraw?.kind === 'marquee' && (
              <rect
                x={Math.min(dragDraw.start.x, dragDraw.current.x) * ppm}
                y={Math.min(dragDraw.start.y, dragDraw.current.y) * ppm}
                width={Math.abs(dragDraw.current.x - dragDraw.start.x) * ppm}
                height={Math.abs(dragDraw.current.y - dragDraw.start.y) * ppm}
                fill="rgba(37, 99, 235, 0.08)"
                stroke="#2563eb"
                strokeWidth={1}
                strokeDasharray="4 3"
                pointerEvents="none"
              />
            )}

            {/* Live Drag-Draw Preview (Rect / Line) */}
            {dragDraw?.kind === 'rect' && (
              <rect
                x={Math.min(dragDraw.start.x, dragDraw.current.x) * ppm}
                y={Math.min(dragDraw.start.y, dragDraw.current.y) * ppm}
                width={Math.abs(dragDraw.current.x - dragDraw.start.x) * ppm}
                height={Math.abs(dragDraw.current.y - dragDraw.start.y) * ppm}
                fill="rgba(59, 130, 246, 0.1)"
                stroke="#2563eb"
                strokeWidth={2}
                strokeDasharray="6 4"
                pointerEvents="none"
              />
            )}

            {dragDraw?.kind === 'line' && (
              <line
                x1={dragDraw.start.x * ppm}
                y1={dragDraw.start.y * ppm}
                x2={dragDraw.current.x * ppm}
                y2={dragDraw.current.y * ppm}
                stroke="#2563eb"
                strokeWidth={2.5}
                strokeDasharray="6 4"
                pointerEvents="none"
              />
            )}

            {/* Live Polygon Drawing Preview */}
            {polyPoints.length > 0 && (
              <g pointerEvents="none">
                <polyline
                  points={[
                    ...polyPoints,
                    ...(cursorMeters ? [cursorMeters] : []),
                  ]
                    .map((p) => `${p.x * ppm},${p.y * ppm}`)
                    .join(' ')}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
                {polyPoints.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x * ppm}
                    cy={p.y * ppm}
                    r={idx === 0 ? 5.5 : 4}
                    fill={idx === 0 ? '#2563eb' : '#ffffff'}
                    stroke="#2563eb"
                    strokeWidth={2}
                  />
                ))}
              </g>
            )}
          </svg>
        </div>

        <div
          style={{ width: widthPx + 8 }}
          className="mt-1.5 flex items-center justify-between px-0.5 text-[11px] font-medium text-slate-600"
        >
          <span>0 m</span>
          <span>{Math.round(config.widthMeters / 2)} m</span>
          <span>{config.widthMeters} m</span>
        </div>
      </div>

      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 rounded-lg border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs text-slate-600 shadow-sm backdrop-blur-xs">
        <span className="font-medium text-slate-800">
          {activeToolInfo?.label}
        </span>
        <span className="text-slate-300">|</span>
        <span>
          {polyPoints.length > 0
            ? `${polyPoints.length} pts · Double-click, Enter, or click start point to finish (Esc to cancel)`
            : cursorMeters
              ? `X: ${cursorMeters.x.toFixed(1)} m, Y: ${cursorMeters.y.toFixed(1)} m`
              : 'Shift+Click or Drag to multi-select · Alt+Drag to pan'}
        </span>
      </div>
    </main>
  );
}
