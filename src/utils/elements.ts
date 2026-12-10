import type {
  DoorElement,
  FloorElement,
  HexRoomElement,
  LinearLightElement,
  Point,
  PointLightElement,
  PolygonElement,
  RectRoomElement,
  TextElement,
  ToolType,
  WallLineElement,
} from '../types/editor';

export function createId(prefix = 'el'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function sanitizeSvgId(raw: string): string {
  const cleaned = raw.trim().replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!cleaned) return createId('el');
  return /^[A-Za-z]/.test(cleaned) ? cleaned : `el-${cleaned}`;
}

export function getHexagonPoints(radius: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    pts.push({
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
    });
  }
  return pts;
}

export function createDefaultElement(
  tool: Exclude<ToolType, 'select'>,
  x: number,
  y: number,
): FloorElement {
  const id = createId();

  switch (tool) {
    case 'rect-room': {
      const el: RectRoomElement = {
        id,
        type: 'rect-room',
        layer: 'floor',
        x: x - 3,
        y: y - 2,
        width: 6,
        height: 4,
        rotation: 0,
        stroke: '#94a3b8',
        strokeWidth: 2.5,
        fill: '#ffffff',
        fillOpacity: 0,
        label: 'Room',
        labelSize: 13,
        labelColor: '#1e293b',
      };
      return el;
    }

    case 'hex-room': {
      const el: HexRoomElement = {
        id,
        type: 'hex-room',
        layer: 'floor',
        x,
        y,
        radius: 2.5,
        rotation: 0,
        stroke: '#94a3b8',
        strokeWidth: 2.5,
        fill: '#ffffff',
        fillOpacity: 0,
        label: 'Room',
        labelSize: 13,
        labelColor: '#1e293b',
      };
      return el;
    }

    case 'custom-shape': {
      const el: PolygonElement = {
        id,
        type: 'custom-shape',
        layer: 'zones',
        x,
        y,
        points: [
          { x: -2, y: -2 },
          { x: 2, y: -2 },
          { x: 2, y: 2 },
          { x: -2, y: 2 },
        ],
        rotation: 0,
        stroke: '#0284c7',
        strokeWidth: 2,
        fill: '#bbf7d0',
        fillOpacity: 0.45,
        label: '',
        labelSize: 13,
        labelColor: '#0f172a',
      };
      return el;
    }

    case 'floor-outline': {
      const el: PolygonElement = {
        id,
        type: 'floor-outline',
        layer: 'floor',
        x,
        y,
        points: [
          { x: -6, y: -4 },
          { x: 6, y: -4 },
          { x: 6, y: 4 },
          { x: -6, y: 4 },
        ],
        rotation: 0,
        stroke: '#0f172a',
        strokeWidth: 3,
        fill: '#ffffff',
        fillOpacity: 0,
      };
      return el;
    }

    case 'wall-line': {
      const el: WallLineElement = {
        id,
        type: 'wall-line',
        layer: 'floor',
        x: x - 2,
        y,
        dx: 4,
        dy: 0,
        rotation: 0,
        stroke: '#94a3b8',
        strokeWidth: 2.5,
        fill: 'none',
        fillOpacity: 0,
      };
      return el;
    }

    case 'point-light': {
      const el: PointLightElement = {
        id,
        type: 'point-light',
        layer: 'lighting',
        x,
        y,
        radius: 0.35,
        rotation: 0,
        stroke: '#1d4ed8',
        strokeWidth: 1.5,
        fill: '#2563eb',
        fillOpacity: 1,
      };
      return el;
    }

    case 'linear-light': {
      const el: LinearLightElement = {
        id,
        type: 'linear-light',
        layer: 'lighting',
        x,
        y,
        length: 2.4,
        thickness: 0.55,
        rotation: 0,
        stroke: '#b45309',
        strokeWidth: 1.5,
        fill: '#fde68a',
        fillOpacity: 1,
      };
      return el;
    }

    case 'door': {
      const el: DoorElement = {
        id,
        type: 'door',
        layer: 'floor',
        x,
        y,
        width: 2.2,
        flip: false,
        rotation: 0,
        stroke: '#64748b',
        strokeWidth: 2,
        fill: 'none',
        fillOpacity: 0,
      };
      return el;
    }

    case 'text': {
      const el: TextElement = {
        id,
        type: 'text',
        layer: 'labels',
        x,
        y,
        rotation: 0,
        stroke: 'none',
        strokeWidth: 0,
        fill: 'none',
        fillOpacity: 0,
        text: 'Label',
        fontSize: 14,
        color: '#0f172a',
        fontWeight: 'medium',
      };
      return el;
    }
  }
}

export function getElementCenter(el: FloorElement): Point {
  switch (el.type) {
    case 'rect-room':
      return { x: el.x + el.width / 2, y: el.y + el.height / 2 };
    case 'wall-line':
      return { x: el.x + el.dx / 2, y: el.y + el.dy / 2 };
    case 'custom-shape':
    case 'floor-outline': {
      if (el.points.length === 0) return { x: el.x, y: el.y };
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of el.points) {
        minX = Math.min(minX, p.x);
        maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y);
        maxY = Math.max(maxY, p.y);
      }
      return {
        x: el.x + (minX + maxX) / 2,
        y: el.y + (minY + maxY) / 2,
      };
    }
    default:
      return { x: el.x, y: el.y };
  }
}

