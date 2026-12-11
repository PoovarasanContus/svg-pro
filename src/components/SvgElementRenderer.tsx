import type { MouseEvent } from 'react';
import type { FloorElement } from '../types/editor';
import { getElementCenter, getHexagonPoints } from '../utils/elements';

interface SvgElementRendererProps {
  element: FloorElement;
  ppm: number;
  isSelected: boolean;
  isLocked: boolean;
  onMouseDown: (e: MouseEvent<SVGGElement>, element: FloorElement) => void;
}

export function SvgElementRenderer({
  element,
  ppm,
  isSelected,
  isLocked,
  onMouseDown,
}: SvgElementRendererProps) {
  const center = getElementCenter(element);
  const cxPx = center.x * ppm;
  const cyPx = center.y * ppm;
  const transform = element.rotation
    ? `rotate(${element.rotation} ${cxPx} ${cyPx})`
    : undefined;

  const commonStrokeProps = {
    stroke: element.stroke,
    strokeWidth: element.strokeWidth,
    strokeDasharray: element.strokeDasharray || undefined,
    fill: element.fillOpacity > 0 ? element.fill : 'none',
    fillOpacity: element.fillOpacity,
  };

  const renderShape = () => {
    switch (element.type) {
      case 'rect-room': {
        const x = element.x * ppm;
        const y = element.y * ppm;
        const w = element.width * ppm;
        const h = element.height * ppm;
        return (
          <>
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              {...commonStrokeProps}
              pointerEvents="all"
            />
            {element.label && (
              <text
                x={x + w / 2}
                y={y + h / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={element.labelSize ?? 13}
                fill={element.labelColor ?? '#1e293b'}
                fontFamily="system-ui, -apple-system, sans-serif"
                className="pointer-events-none select-none"
              >
                {element.label}
              </text>
            )}
          </>
        );
      }

      case 'hex-room': {
        const pts = getHexagonPoints(element.radius * ppm)
          .map((p) => `${element.x * ppm + p.x},${element.y * ppm + p.y}`)
          .join(' ');
        return (
          <>
            <polygon points={pts} {...commonStrokeProps} pointerEvents="all" />
            {element.label && (
              <text
                x={element.x * ppm}
                y={element.y * ppm}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={element.labelSize ?? 13}
                fill={element.labelColor ?? '#1e293b'}
                fontFamily="system-ui, -apple-system, sans-serif"
                className="pointer-events-none select-none"
              >
                {element.label}
              </text>
            )}
          </>
        );
      }

      case 'custom-shape':
      case 'floor-outline': {
        const pts = element.points
          .map((p) => `${(element.x + p.x) * ppm},${(element.y + p.y) * ppm}`)
          .join(' ');
        const isClosed = element.closed !== false;
        return (
          <>
            {isClosed ? (
              <polygon
                points={pts}
                strokeLinejoin="round"
                {...commonStrokeProps}
                pointerEvents="all"
              />
            ) : (
              <polyline
                points={pts}
                strokeLinecap="round"
                strokeLinejoin="round"
                {...commonStrokeProps}
                pointerEvents="all"
              />
            )}
            {element.label && (
              <text
                x={cxPx}
                y={cyPx}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={element.labelSize ?? 13}
                fill={element.labelColor ?? '#0f172a'}
                fontFamily="system-ui, -apple-system, sans-serif"
                className="pointer-events-none select-none"
              >
                {element.label}
              </text>
            )}
          </>
        );
      }

      case 'wall-line': {
        const x1 = element.x * ppm;
        const y1 = element.y * ppm;
        const x2 = (element.x + element.dx) * ppm;
        const y2 = (element.y + element.dy) * ppm;
        return (
          <>
            {/* Invisible wider hit target */}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="transparent"
              strokeWidth={Math.max(12, element.strokeWidth + 8)}
            />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={element.stroke}
              strokeWidth={element.strokeWidth}
              strokeDasharray={element.strokeDasharray || undefined}
              strokeLinecap="round"
            />
          </>
        );
      }

      case 'point-light': {
        const r = Math.max(4, element.radius * ppm);
        return (
          <circle
            cx={element.x * ppm}
            cy={element.y * ppm}
            r={r}
            stroke={element.stroke}
            strokeWidth={element.strokeWidth}
            fill={element.fill}
            fillOpacity={element.fillOpacity}
          />
        );
      }

      case 'linear-light': {
        const w = element.length * ppm;
        const h = element.thickness * ppm;
        const x = element.x * ppm - w / 2;
        const y = element.y * ppm - h / 2;
        return (
          <rect
            x={x}
            y={y}
            width={w}
            height={h}
            rx={h / 2}
            ry={h / 2}
            stroke={element.stroke}
            strokeWidth={element.strokeWidth}
            fill={element.fill}
            fillOpacity={element.fillOpacity}
          />
        );
      }

      case 'door': {
        const w = element.width * ppm;
        const x = element.x * ppm;
        const y = element.y * ppm;
        const dir = element.flip ? -1 : 1;
        const leafX = x + w * 0.72;
        const leafY = y - dir * w * 0.72;
        return (
          <>
            {/* Hit box */}
            <rect
              x={x - 6}
              y={Math.min(y, leafY) - 6}
              width={w + 12}
              height={Math.abs(leafY - y) + 12}
              fill="transparent"
            />
            {/* Wall hinge ticks */}
            <line
              x1={x}
              y1={y - 4}
              x2={x}
              y2={y + 4}
              stroke={element.stroke}
              strokeWidth={element.strokeWidth}
              strokeLinecap="round"
            />
            <line
              x1={x + w}
              y1={y - 4}
              x2={x + w}
              y2={y + 4}
              stroke={element.stroke}
              strokeWidth={element.strokeWidth}
              strokeLinecap="round"
            />
            {/* Angled door leaf */}
            <line
              x1={x}
              y1={y}
              x2={leafX}
              y2={leafY}
              stroke={element.stroke}
              strokeWidth={element.strokeWidth}
              strokeLinecap="round"
            />
          </>
        );
      }

      case 'text': {
        return (
          <text
            x={element.x * ppm}
            y={element.y * ppm}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={element.fontSize}
            fontWeight={element.fontWeight ?? 'medium'}
            fill={element.color}
            fontFamily="system-ui, -apple-system, sans-serif"
            className="select-none"
          >
            {element.text}
          </text>
        );
      }
    }
  };

  return (
    <g
      id={element.id}
      transform={transform}
      onMouseDown={(e) => onMouseDown(e, element)}
      className={isLocked ? 'cursor-not-allowed' : 'cursor-move'}
      style={
        isSelected
          ? { filter: 'drop-shadow(0 0 3px rgba(37, 99, 235, 0.75))' }
          : undefined
      }
    >
      {renderShape()}
    </g>
  );
}

