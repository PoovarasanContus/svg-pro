import type {
  CanvasConfig,
  FloorElement,
  LinearLightElement,
  Point,
  PointLightElement,
  PolygonElement,
  RectRoomElement,
  TextElement,
  WallLineElement,
} from '../types/editor';
import { createId, sanitizeSvgId } from './elements';

function parseNum(val: string | null, fallback = 0): number {
  if (!val) return fallback;
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : fallback;
}

function parsePointsAttr(pointsStr: string): Point[] {
  const nums = pointsStr
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const pts: Point[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push({ x: nums[i], y: nums[i + 1] });
  }
  return pts;
}

function parseRotate(transform: string | null): number {
  if (!transform) return 0;
  const match = transform.match(/rotate\(\s*([-+]?\d*\.?\d+)/i);
  return match ? parseFloat(match[1]) : 0;
}

function parseTranslate(transform: string | null): Point {
  if (!transform) return { x: 0, y: 0 };
  const match = transform.match(
    /translate\(\s*([-+]?\d*\.?\d+)(?:[\s,]+([-+]?\d*\.?\d+))?\s*\)/i,
  );
  if (!match) return { x: 0, y: 0 };
  return {
    x: parseFloat(match[1]) || 0,
    y: match[2] ? parseFloat(match[2]) || 0 : 0,
  };
}

function parsePathToPolylines(d: string): { points: Point[]; closed: boolean }[] {
  const subpaths: { points: Point[]; closed: boolean }[] = [];
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return subpaths;

  let i = 0;
  let cmd = '';
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let current: Point[] = [];

  const nextNum = () => {
    const v = parseFloat(tokens[i++]);
    return Number.isFinite(v) ? v : 0;
  };

  const flush = (closed: boolean) => {
    if (current.length >= 2) {
      subpaths.push({ points: current, closed });
    }
    current = [];
  };

  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[a-zA-Z]$/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'Z' || cmd === 'z') {
        cx = sx;
        cy = sy;
        flush(true);
        continue;
      }
    }

    switch (cmd) {
      case 'M':
        flush(false);
        cx = nextNum();
        cy = nextNum();
        sx = cx;
        sy = cy;
        current.push({ x: cx, y: cy });
        cmd = 'L';
        break;
      case 'm':
        flush(false);
        cx += nextNum();
        cy += nextNum();
        sx = cx;
        sy = cy;
        current.push({ x: cx, y: cy });
        cmd = 'l';
        break;
      case 'L':
        cx = nextNum();
        cy = nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 'l':
        cx += nextNum();
        cy += nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 'H':
        cx = nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 'h':
        cx += nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 'V':
        cy = nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 'v':
        cy += nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 'C': {
        const x1 = nextNum();
        const y1 = nextNum();
        const x2 = nextNum();
        const y2 = nextNum();
        const x3 = nextNum();
        const y3 = nextNum();
        const steps = 8;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const u = 1 - t;
          current.push({
            x: u * u * u * cx + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
            y: u * u * u * cy + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
          });
        }
        cx = x3;
        cy = y3;
        break;
      }
      case 'c': {
        const x1 = cx + nextNum();
        const y1 = cy + nextNum();
        const x2 = cx + nextNum();
        const y2 = cy + nextNum();
        const x3 = cx + nextNum();
        const y3 = cy + nextNum();
        const steps = 8;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const u = 1 - t;
          current.push({
            x: u * u * u * cx + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
            y: u * u * u * cy + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
          });
        }
        cx = x3;
        cy = y3;
        break;
      }
      case 'Q': {
        const x1 = nextNum();
        const y1 = nextNum();
        const x2 = nextNum();
        const y2 = nextNum();
        const steps = 6;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const u = 1 - t;
          current.push({
            x: u * u * cx + 2 * u * t * x1 + t * t * x2,
            y: u * u * cy + 2 * u * t * y1 + t * t * y2,
          });
        }
        cx = x2;
        cy = y2;
        break;
      }
      case 'q': {
        const x1 = cx + nextNum();
        const y1 = cy + nextNum();
        const x2 = cx + nextNum();
        const y2 = cy + nextNum();
        const steps = 6;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const u = 1 - t;
          current.push({
            x: u * u * cx + 2 * u * t * x1 + t * t * x2,
            y: u * u * cy + 2 * u * t * y1 + t * t * y2,
          });
        }
        cx = x2;
        cy = y2;
        break;
      }
      case 'S':
        i += 2;
        cx = nextNum();
        cy = nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 's':
        i += 2;
        cx += nextNum();
        cy += nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 'A':
        i += 5;
        cx = nextNum();
        cy = nextNum();
        current.push({ x: cx, y: cy });
        break;
      case 'a':
        i += 5;
        cx += nextNum();
        cy += nextNum();
        current.push({ x: cx, y: cy });
        break;
      default:
        i++;
        break;
    }
  }
  flush(false);
  return subpaths;
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ef4444',
  green: '#22c55e',
  blue: '#2563eb',
  yellow: '#eab308',
  gray: '#64748b',
  grey: '#64748b',
  currentcolor: '#0f172a',
};

function normalizeColor(raw: string): string {
  const c = raw.trim();
  if (!c || c === 'none' || c === 'transparent') return c;
  const lower = c.toLowerCase();
  if (NAMED_COLORS[lower]) return NAMED_COLORS[lower];
  if (/^#[0-9a-f]{3}$/i.test(c)) {
    return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}`;
  }
  return c;
}

function getEffectiveStyle(el: Element, attr: string, fallback: string): string {
  let curr: Element | null = el;
  while (curr) {
    const direct = curr.getAttribute(attr);
    if (direct) return direct;
    const style = curr.getAttribute('style');
    if (style) {
      const regex = new RegExp(`(?:^|;)\\s*${attr}\\s*:\\s*([^;]+)`, 'i');
      const m = style.match(regex);
      if (m) return m[1].trim();
    }
    curr = curr.parentElement;
  }
  return fallback;
}

export function parseSvgToElements(
  svgText: string,
  config: CanvasConfig,
): FloorElement[] {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const svgRoot = doc.querySelector('svg');
  if (!svgRoot) return [];

  // Determine source coordinate space
  let srcW = parseNum(svgRoot.getAttribute('width'), 0);
  let srcH = parseNum(svgRoot.getAttribute('height'), 0);
  let vbX = 0;
  let vbY = 0;

  const viewBox = svgRoot.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (parts.length === 4 && parts.every(Number.isFinite)) {
      vbX = parts[0];
      vbY = parts[1];
      srcW = parts[2];
      srcH = parts[3];
    }
  }

  if (srcW <= 0) srcW = config.widthMeters * config.pixelsPerMeter;
  if (srcH <= 0) srcH = config.heightMeters * config.pixelsPerMeter;

  // Scale source coordinates to fit nicely inside canvas meters
  const scaleX = config.widthMeters / srcW;
  const scaleY = config.heightMeters / srcH;
  const scale = Math.min(scaleX, scaleY);

  const toMeterX = (px: number) => +((px - vbX) * scale).toFixed(2);
  const toMeterY = (py: number) => +((py - vbY) * scale).toFixed(2);
  const toMeterLen = (px: number) => +(px * scale).toFixed(2);

  const results: FloorElement[] = [];
  const usedIds = new Set<string>();

  const pickNodeId = (node: Element, fallbackPrefix: string): string => {
    const raw = node.getAttribute('id') || node.parentElement?.getAttribute('id');
    const base = raw ? sanitizeSvgId(raw) : createId(fallbackPrefix);
    let candidate = base;
    let i = 2;
    while (usedIds.has(candidate)) {
      candidate = `${base}-${i++}`;
    }
    usedIds.add(candidate);
    return candidate;
  };

  const walk = (
    node: Element,
    inheritedRotation: number,
    inheritedTranslate: Point,
  ) => {
    const tAttr = node.getAttribute('transform');
    const rot = inheritedRotation + parseRotate(tAttr);
    const tr = parseTranslate(tAttr);
    const tx = inheritedTranslate.x + tr.x;
    const ty = inheritedTranslate.y + tr.y;

    const tag = node.tagName.toLowerCase();

    if (
      tag === 'defs' ||
      tag === 'clippath' ||
      tag === 'mask' ||
      tag === 'pattern' ||
      tag === 'style' ||
      tag === 'title' ||
      tag === 'desc' ||
      tag === 'metadata'
    ) {
      return;
    }

    if (tag === 'g' || tag === 'svg') {
      for (const child of Array.from(node.children)) {
        walk(child, rot, { x: tx, y: ty });
      }
      return;
    }

    const rawStroke = normalizeColor(getEffectiveStyle(node, 'stroke', ''));
    const fill = normalizeColor(getEffectiveStyle(node, 'fill', 'none'));
    const fillOpacityRaw = getEffectiveStyle(node, 'fill-opacity', '');
    const fillOpacity =
      fill === 'none' || fill === 'transparent'
        ? 0
        : fillOpacityRaw
          ? parseNum(fillOpacityRaw, 1)
          : 1;

    // Skip invisible spacer shapes (e.g. <path d="M0 0h24v24H0z" fill="none"/>)
    if (
      tag !== 'text' &&
      fillOpacity === 0 &&
      (!rawStroke || rawStroke === 'none' || rawStroke === 'transparent')
    ) {
      return;
    }

    const stroke = rawStroke || (fillOpacity > 0 ? 'none' : '#64748b');
    const strokeWidth =
      stroke === 'none'
        ? 0
        : parseNum(getEffectiveStyle(node, 'stroke-width', '2'), 2);
    const dash = getEffectiveStyle(node, 'stroke-dasharray', '');

    if (tag === 'rect') {
      const xPx = parseNum(node.getAttribute('x')) + tx;
      const yPx = parseNum(node.getAttribute('y')) + ty;
      const wPx = parseNum(node.getAttribute('width'));
      const hPx = parseNum(node.getAttribute('height'));
      const rxPx = parseNum(node.getAttribute('rx'));

      // Skip full-canvas white background rect
      const isWhiteBg =
        (fill === '#ffffff' || fill === '#fff' || fill === 'white') &&
        wPx >= srcW * 0.95 &&
        hPx >= srcH * 0.95;
      if (isWhiteBg || wPx <= 0 || hPx <= 0) return;

      // Pill-shaped rect -> Linear Light
      if (rxPx > 0 && (rxPx >= hPx * 0.35 || rxPx >= wPx * 0.35)) {
        const cx = toMeterX(xPx + wPx / 2);
        const cy = toMeterY(yPx + hPx / 2);
        const el: LinearLightElement = {
          id: pickNodeId(node, 'linear-light'),
          type: 'linear-light',
          layer: 'lighting',
          x: cx,
          y: cy,
          length: Math.max(0.4, toMeterLen(wPx)),
          thickness: Math.max(0.2, toMeterLen(hPx)),
          rotation: rot,
          stroke: stroke === 'none' ? '#b45309' : stroke,
          strokeWidth,
          fill: fill === 'none' ? '#fde68a' : fill,
          fillOpacity: fill === 'none' ? 1 : fillOpacity,
        };
        results.push(el);
        return;
      }

      const el: RectRoomElement = {
        id: pickNodeId(node, 'rect'),
        type: 'rect-room',
        layer: fillOpacity > 0 && fill !== '#ffffff' ? 'zones' : 'floor',
        x: toMeterX(xPx),
        y: toMeterY(yPx),
        width: Math.max(0.25, toMeterLen(wPx)),
        height: Math.max(0.25, toMeterLen(hPx)),
        rotation: rot,
        stroke: stroke === 'none' ? '#94a3b8' : stroke,
        strokeWidth,
        strokeDasharray: dash || undefined,
        fill: fill === 'none' ? '#ffffff' : fill,
        fillOpacity,
      };
      results.push(el);
      return;
    }

    if (tag === 'polygon' || tag === 'polyline') {
      const pts = parsePointsAttr(node.getAttribute('points') || '');
      if (pts.length < 2) return;
      const originX = toMeterX(pts[0].x + tx);
      const originY = toMeterY(pts[0].y + ty);
      const relPts = pts.map((p) => ({
        x: +(toMeterX(p.x + tx) - originX).toFixed(2),
        y: +(toMeterY(p.y + ty) - originY).toFixed(2),
      }));

      const isOutline =
        (stroke === '#0f172a' || stroke === '#000000' || stroke === 'black') &&
        fillOpacity === 0;

      const el: PolygonElement = {
        id: pickNodeId(node, isOutline ? 'outline' : 'zone'),
        type: isOutline ? 'floor-outline' : 'custom-shape',
        layer: isOutline ? 'floor' : 'zones',
        x: originX,
        y: originY,
        points: relPts,
        closed: tag === 'polygon',
        rotation: rot,
        stroke: stroke === 'none' ? '#0284c7' : stroke,
        strokeWidth,
        strokeDasharray: dash || undefined,
        fill: fill === 'none' ? '#ffffff' : fill,
        fillOpacity,
      };
      results.push(el);
      return;
    }

    if (tag === 'line') {
      const x1 = toMeterX(parseNum(node.getAttribute('x1')) + tx);
      const y1 = toMeterY(parseNum(node.getAttribute('y1')) + ty);
      const x2 = toMeterX(parseNum(node.getAttribute('x2')) + tx);
      const y2 = toMeterY(parseNum(node.getAttribute('y2')) + ty);
      const el: WallLineElement = {
        id: pickNodeId(node, 'wall'),
        type: 'wall-line',
        layer: 'floor',
        x: x1,
        y: y1,
        dx: +(x2 - x1).toFixed(2),
        dy: +(y2 - y1).toFixed(2),
        rotation: rot,
        stroke: stroke === 'none' ? '#94a3b8' : stroke,
        strokeWidth,
        strokeDasharray: dash || undefined,
        fill: 'none',
        fillOpacity: 0,
      };
      results.push(el);
      return;
    }

    if (tag === 'circle' || tag === 'ellipse') {
      const cx = toMeterX(parseNum(node.getAttribute('cx')) + tx);
      const cy = toMeterY(parseNum(node.getAttribute('cy')) + ty);
      const rawR =
        tag === 'circle'
          ? parseNum(node.getAttribute('r'), 6)
          : Math.max(
              parseNum(node.getAttribute('rx'), 6),
              parseNum(node.getAttribute('ry'), 6),
            );
      const r = Math.max(0.15, toMeterLen(rawR));
      const el: PointLightElement = {
        id: pickNodeId(node, 'light'),
        type: 'point-light',
        layer: 'lighting',
        x: cx,
        y: cy,
        radius: r,
        rotation: rot,
        stroke: stroke === 'none' ? '#0f172a' : stroke,
        strokeWidth,
        fill: fill === 'none' ? '#ffffff' : fill,
        fillOpacity,
      };
      results.push(el);
      return;
    }

    if (tag === 'path') {
      const d = node.getAttribute('d') || '';
      const subpaths = parsePathToPolylines(d);
      for (const sub of subpaths) {
        if (sub.points.length === 2 && !sub.closed) {
          const x1 = toMeterX(sub.points[0].x + tx);
          const y1 = toMeterY(sub.points[0].y + ty);
          const x2 = toMeterX(sub.points[1].x + tx);
          const y2 = toMeterY(sub.points[1].y + ty);
          const el: WallLineElement = {
            id: pickNodeId(node, 'wall'),
            type: 'wall-line',
            layer: 'floor',
            x: x1,
            y: y1,
            dx: +(x2 - x1).toFixed(2),
            dy: +(y2 - y1).toFixed(2),
            rotation: rot,
            stroke: stroke === 'none' ? '#64748b' : stroke,
            strokeWidth,
            strokeDasharray: dash || undefined,
            fill: 'none',
            fillOpacity: 0,
          };
          results.push(el);
        } else if (sub.points.length >= 2) {
          const originX = toMeterX(sub.points[0].x + tx);
          const originY = toMeterY(sub.points[0].y + ty);
          const relPts = sub.points.map((p) => ({
            x: +(toMeterX(p.x + tx) - originX).toFixed(2),
            y: +(toMeterY(p.y + ty) - originY).toFixed(2),
          }));
          const isOutline =
            (stroke === '#0f172a' || stroke === '#000000' || stroke === 'black') &&
            fillOpacity === 0;
          const el: PolygonElement = {
            id: pickNodeId(node, isOutline ? 'outline' : 'shape'),
            type: isOutline ? 'floor-outline' : 'custom-shape',
            layer: isOutline ? 'floor' : 'zones',
            x: originX,
            y: originY,
            points: relPts,
            closed: sub.closed || fillOpacity > 0,
            rotation: rot,
            stroke: stroke === 'none' ? '#0284c7' : stroke,
            strokeWidth,
            strokeDasharray: dash || undefined,
            fill: fill === 'none' ? '#ffffff' : fill,
            fillOpacity,
          };
          results.push(el);
        }
      }
      return;
    }

    if (tag === 'text') {
      const content = (node.textContent || '').trim();
      if (!content) return;
      const x = toMeterX(parseNum(node.getAttribute('x')) + tx);
      const y = toMeterY(parseNum(node.getAttribute('y')) + ty);
      const fontSize = parseNum(
        getEffectiveStyle(node, 'font-size', '13'),
        13,
      );
      const color = getEffectiveStyle(node, 'fill', '#0f172a');
      const el: TextElement = {
        id: pickNodeId(node, 'text'),
        type: 'text',
        layer: 'labels',
        x,
        y,
        rotation: rot,
        stroke: 'none',
        strokeWidth: 0,
        fill: 'none',
        fillOpacity: 0,
        text: content,
        fontSize,
        color: color === 'none' ? '#0f172a' : color,
        fontWeight: 'medium',
      };
      results.push(el);
    }
  };

  walk(svgRoot, 0, { x: 0, y: 0 });
  return results;
}

