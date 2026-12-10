import type { MouseEvent } from 'react';
import type { FloorElement } from '../types/editor';
import { getElementCenter } from '../utils/elements';

export type HandleKind =
  | { type: 'rotate' }
  | { type: 'rect-se' }
  | { type: 'rect-nw' }
  | { type: 'rect-ne' }
  | { type: 'rect-sw' }
  | { type: 'hex-radius' }
  | { type: 'linear-end' }
  | { type: 'door-end' }
  | { type: 'line-start' }
  | { type: 'line-end' }
  | { type: 'poly-vertex'; index: number };

interface SelectionOverlayProps {
  elements: FloorElement[];
  ppm: number;
  onStartHandle: (
    e: MouseEvent<SVGElement>,
    element: FloorElement,
    handle: HandleKind,
  ) => void;
}

export function SelectionOverlay({
  elements,
  ppm,
  onStartHandle,
}: SelectionOverlayProps) {
  if (elements.length === 0) return null;

  if (elements.length > 1) {
    // Multi-selection dashed bounding boxes
    return (
      <g pointerEvents="none">
        {elements.map((el) => {
          const c = getElementCenter(el);
          return (
            <circle
              key={el.id}
              cx={c.x * ppm}
              cy={c.y * ppm}
              r={6}
              fill="rgba(37, 99, 235, 0.25)"
              stroke="#2563eb"
              strokeWidth={1.5}
            />
          );
        })}
      </g>
    );
  }

  const el = elements[0];
  const center = getElementCenter(el);
  const cx = center.x * ppm;
  const cy = center.y * ppm;
  const transform = el.rotation ? `rotate(${el.rotation} ${cx} ${cy})` : undefined;

  const renderHandle = (
    x: number,
    y: number,
    handle: HandleKind,
    key: string,
    cursor = 'pointer',
  ) => (
    <rect
      key={key}
      x={x - 5}
      y={y - 5}
      width={10}
      height={10}
      rx={2}
      fill="#ffffff"
      stroke="#2563eb"
      strokeWidth={1.75}
      style={{ cursor }}
      onMouseDown={(e) => {
        e.stopPropagation();
        onStartHandle(e, el, handle);
      }}
    />
  );

  const renderRotateHandle = (topY: number) => (
    <g>
      <line
        x1={cx}
        y1={topY}
        x2={cx}
        y2={topY - 22}
        stroke="#2563eb"
        strokeWidth={1.5}
        pointerEvents="none"
      />
      <circle
        cx={cx}
        cy={topY - 26}
        r={5.5}
        fill="#ffffff"
        stroke="#2563eb"
        strokeWidth={1.75}
        style={{ cursor: 'grab' }}
        onMouseDown={(e) => {
          e.stopPropagation();
          onStartHandle(e, el, { type: 'rotate' });
        }}
      />
    </g>
  );

  switch (el.type) {
    case 'rect-room': {
      const x = el.x * ppm;
      const y = el.y * ppm;
      const w = el.width * ppm;
      const h = el.height * ppm;
      return (
        <g transform={transform}>
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            fill="none"
            stroke="#2563eb"
            strokeWidth={1.25}
            strokeDasharray="4 3"
            pointerEvents="none"
          />
          {renderRotateHandle(y)}
          {renderHandle(x, y, { type: 'rect-nw' }, 'nw', 'nwse-resize')}
          {renderHandle(x + w, y, { type: 'rect-ne' }, 'ne', 'nesw-resize')}
          {renderHandle(x, y + h, { type: 'rect-sw' }, 'sw', 'nesw-resize')}
          {renderHandle(x + w, y + h, { type: 'rect-se' }, 'se', 'nwse-resize')}
        </g>
      );
    }

    case 'hex-room': {
      const r = el.radius * ppm;
      return (
        <g transform={transform}>
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke="#2563eb"
            strokeWidth={1.25}
            strokeDasharray="4 3"
            pointerEvents="none"
          />
          {renderRotateHandle(cy - r)}
          {renderHandle(cx + r, cy, { type: 'hex-radius' }, 'rad', 'ew-resize')}
        </g>
      );
    }

    case 'linear-light': {
      const halfW = (el.length * ppm) / 2;
      const halfH = (el.thickness * ppm) / 2;
      return (
        <g transform={transform}>
          <rect
            x={cx - halfW - 3}
            y={cy - halfH - 3}
            width={halfW * 2 + 6}
            height={halfH * 2 + 6}
            fill="none"
            stroke="#2563eb"
            strokeWidth={1.25}
            strokeDasharray="4 3"
            pointerEvents="none"
          />
          {renderRotateHandle(cy - halfH - 3)}
          {renderHandle(
            cx + halfW,
            cy,
            { type: 'linear-end' },
            'len',
            'ew-resize',
          )}
        </g>
      );
    }

    case 'door': {
      const x = el.x * ppm;
      const y = el.y * ppm;
      const w = el.width * ppm;
      return (
        <g transform={transform}>
          {renderRotateHandle(y - 10)}
          {renderHandle(x + w, y, { type: 'door-end' }, 'dw', 'ew-resize')}
        </g>
      );
    }

    case 'wall-line': {
      const x1 = el.x * ppm;
      const y1 = el.y * ppm;
      const x2 = (el.x + el.dx) * ppm;
      const y2 = (el.y + el.dy) * ppm;
      return (
        <g transform={transform}>
          {renderHandle(x1, y1, { type: 'line-start' }, 'ls', 'move')}
          {renderHandle(x2, y2, { type: 'line-end' }, 'le', 'move')}
        </g>
      );
    }

    case 'custom-shape':
    case 'floor-outline': {
      const minY =
        Math.min(...el.points.map((p) => (el.y + p.y) * ppm)) || cy;
      return (
        <g transform={transform}>
          {renderRotateHandle(minY)}
          {el.points.map((p, idx) =>
            renderHandle(
              (el.x + p.x) * ppm,
              (el.y + p.y) * ppm,
              { type: 'poly-vertex', index: idx },
              `v-${idx}`,
              'move',
            ),
          )}
        </g>
      );
    }

    case 'point-light':
    case 'text': {
      return (
        <g transform={transform}>
          <circle
            cx={cx}
            cy={cy}
            r={12}
            fill="none"
            stroke="#2563eb"
            strokeWidth={1.25}
            strokeDasharray="3 3"
            pointerEvents="none"
          />
          {el.type === 'text' && renderRotateHandle(cy - 12)}
        </g>
      );
    }
  }
}

