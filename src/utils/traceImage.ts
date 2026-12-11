import type { CanvasConfig, Point, WallLineElement } from '../types/editor';
import { createId } from './elements';

function rdpSimplify(points: Point[], epsilon: number): Point[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  const first = points[0];
  const last = points[points.length - 1];
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const lenSq = dx * dx + dy * dy;

  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const dist =
      lenSq === 0
        ? Math.hypot(p.x - first.x, p.y - first.y)
        : Math.hypot(
            p.x - (first.x + (((p.x - first.x) * dx + (p.y - first.y) * dy) / lenSq) * dx),
            p.y - (first.y + (((p.x - first.x) * dx + (p.y - first.y) * dy) / lenSq) * dy),
          );
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

/** Zhang-Suen morphological thinning: reduces thick walls to 1px centerlines */
function thinBinaryGrid(grid: Uint8Array, w: number, h: number): void {
  const toRemove: number[] = [];
  let changed = true;
  let iter = 0;

  while (changed && iter < 25) {
    changed = false;
    iter++;

    for (let step = 0; step < 2; step++) {
      toRemove.length = 0;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (grid[idx] === 0) continue;

          const p2 = grid[(y - 1) * w + x];
          const p3 = grid[(y - 1) * w + (x + 1)];
          const p4 = grid[y * w + (x + 1)];
          const p5 = grid[(y + 1) * w + (x + 1)];
          const p6 = grid[(y + 1) * w + x];
          const p7 = grid[(y + 1) * w + (x - 1)];
          const p8 = grid[y * w + (x - 1)];
          const p9 = grid[(y - 1) * w + (x - 1)];

          const neighbors = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
          if (neighbors < 2 || neighbors > 6) continue;

          const transitions =
            (p2 === 0 && p3 === 1 ? 1 : 0) +
            (p3 === 0 && p4 === 1 ? 1 : 0) +
            (p4 === 0 && p5 === 1 ? 1 : 0) +
            (p5 === 0 && p6 === 1 ? 1 : 0) +
            (p6 === 0 && p7 === 1 ? 1 : 0) +
            (p7 === 0 && p8 === 1 ? 1 : 0) +
            (p8 === 0 && p9 === 1 ? 1 : 0) +
            (p9 === 0 && p2 === 1 ? 1 : 0);

          if (transitions !== 1) continue;

          if (step === 0) {
            if (p2 * p4 * p6 !== 0 || p4 * p6 * p8 !== 0) continue;
          } else {
            if (p2 * p4 * p8 !== 0 || p2 * p6 * p8 !== 0) continue;
          }

          toRemove.push(idx);
        }
      }

      if (toRemove.length > 0) {
        changed = true;
        for (const idx of toRemove) grid[idx] = 0;
      }
    }
  }
}

const NEIGHBORS: [number, number][] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
];

export async function traceImageToElements(
  imageUrl: string,
  config: CanvasConfig,
  threshold = 165,
  bgScale = 1,
  bgOffset: Point = { x: 0, y: 0 },
): Promise<WallLineElement[]> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load image for tracing'));
    el.src = imageUrl;
  });

  const maxDim = 480;
  const scaleDown = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(16, Math.round(img.width * scaleDown));
  const h = Math.max(16, Math.round(img.height * scaleDown));

  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return [];

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const { data } = ctx.getImageData(0, 0, w, h);
  const grid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const lum =
      0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    grid[i] = data[i * 4 + 3] > 128 && lum < threshold ? 1 : 0;
  }

  thinBinaryGrid(grid, w, h);

  const getNeighbors = (x: number, y: number): Point[] => {
    const pts: Point[] = [];
    for (const [dx, dy] of NEIGHBORS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && grid[ny * w + nx] === 1) {
        pts.push({ x: nx, y: ny });
      }
    }
    return pts;
  };

  // Trace skeleton chains between endpoints / junctions
  const visitedEdges = new Set<string>();
  const chains: Point[][] = [];

  const edgeKey = (a: Point, b: Point) =>
    a.x < b.x || (a.x === b.x && a.y < b.y)
      ? `${a.x},${a.y}-${b.x},${b.y}`
      : `${b.x},${b.y}-${a.x},${a.y}`;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x] === 0) continue;
      const nbrs = getNeighbors(x, y);
      // Prefer starting from endpoints (1) or junctions (>=3)
      if (nbrs.length === 2) continue;

      for (const next of nbrs) {
        const startPt = { x, y };
        const ek = edgeKey(startPt, next);
        if (visitedEdges.has(ek)) continue;

        const chain: Point[] = [startPt, next];
        visitedEdges.add(ek);
        let curr = next;

        while (chain.length < 2000) {
          const currNbrs = getNeighbors(curr.x, curr.y);
          if (currNbrs.length !== 2) break; // Reached endpoint or junction
          const unvisited = currNbrs.find(
            (n) => !visitedEdges.has(edgeKey(curr, n)),
          );
          if (!unvisited) break;
          visitedEdges.add(edgeKey(curr, unvisited));
          chain.push(unvisited);
          curr = unvisited;
        }

        if (chain.length >= 6) {
          chains.push(chain);
        }
      }
    }
  }

  // Catch any closed loops with degree === 2 everywhere
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y * w + x] === 0) continue;
      const startPt = { x, y };
      for (const next of getNeighbors(x, y)) {
        const ek = edgeKey(startPt, next);
        if (visitedEdges.has(ek)) continue;
        const chain: Point[] = [startPt, next];
        visitedEdges.add(ek);
        let curr = next;
        while (chain.length < 2000) {
          const unvisited = getNeighbors(curr.x, curr.y).find(
            (n) => !visitedEdges.has(edgeKey(curr, n)),
          );
          if (!unvisited) break;
          visitedEdges.add(edgeKey(curr, unvisited));
          chain.push(unvisited);
          curr = unvisited;
        }
        if (chain.length >= 8) {
          chains.push(chain);
        }
      }
    }
  }

  const targetW = config.widthMeters * bgScale;
  const targetH = config.heightMeters * bgScale;
  const fitScale = Math.min(targetW / w, targetH / h);
  const offsetX = bgOffset.x + (targetW - w * fitScale) / 2;
  const offsetY = bgOffset.y + (targetH - h * fitScale) / 2;

  const lines: WallLineElement[] = [];
  for (const chain of chains) {
    const simplified = rdpSimplify(chain, 1.8);
    for (let i = 0; i < simplified.length - 1; i++) {
      const p1 = simplified[i];
      const p2 = simplified[i + 1];
      const x1 = +(offsetX + p1.x * fitScale).toFixed(2);
      const y1 = +(offsetY + p1.y * fitScale).toFixed(2);
      const x2 = +(offsetX + p2.x * fitScale).toFixed(2);
      const y2 = +(offsetY + p2.y * fitScale).toFixed(2);
      const dx = +(x2 - x1).toFixed(2);
      const dy = +(y2 - y1).toFixed(2);
      // Skip tiny text/noise specks under 0.45m
      if (Math.hypot(dx, dy) < 0.45) continue;

      lines.push({
        id: createId(`trace-wall-${lines.length + 1}`),
        type: 'wall-line',
        layer: 'floor',
        x: x1,
        y: y1,
        dx,
        dy,
        rotation: 0,
        stroke: '#0f172a',
        strokeWidth: 2,
        fill: 'none',
        fillOpacity: 0,
      });
      if (lines.length >= 250) return lines;
    }
  }

  return lines;
}
