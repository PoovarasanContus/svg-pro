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

function getEffectiveStyle(el: Element, attr: string, fallback: string): string {
  const direct = el.getAttribute(attr);
  if (direct) return direct;
  const style = el.getAttribute('style');
  if (style) {
    const regex = new RegExp(`(?:^|;)\\s*${attr}\\s*:\\s*([^;]+)`, 'i');
    const m = style.match(regex);
    if (m) return m[1].trim();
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

    if (tag === 'g' || tag === 'svg') {
      for (const child of Array.from(node.children)) {
        walk(child, rot, { x: tx, y: ty });
      }
      return;
    }

    const stroke = getEffectiveStyle(node, 'stroke', '#64748b');
    const strokeWidth = parseNum(
      getEffectiveStyle(node, 'stroke-width', '2'),
      2,
    );
    const fill = getEffectiveStyle(node, 'fill', 'none');
    const fillOpacityRaw = getEffectiveStyle(node, 'fill-opacity', '');
    const fillOpacity =
      fill === 'none' || fill === 'transparent'
        ? 0
        : fillOpacityRaw
          ? parseNum(fillOpacityRaw, 1)
          : 1;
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

    if (tag === 'circle') {
      const cx = toMeterX(parseNum(node.getAttribute('cx')) + tx);
      const cy = toMeterY(parseNum(node.getAttribute('cy')) + ty);
      const r = Math.max(0.15, toMeterLen(parseNum(node.getAttribute('r'), 6)));
      const el: PointLightElement = {
        id: pickNodeId(node, 'light'),
        type: 'point-light',
        layer: 'lighting',
        x: cx,
        y: cy,
        radius: r,
        rotation: rot,
        stroke: stroke === 'none' ? '#1d4ed8' : stroke,
        strokeWidth,
        fill: fill === 'none' ? '#2563eb' : fill,
        fillOpacity: fill === 'none' ? 1 : fillOpacity,
      };
      results.push(el);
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

