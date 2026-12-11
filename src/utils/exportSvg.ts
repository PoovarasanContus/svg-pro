import type { CanvasConfig, FloorElement, LayerConfig } from '../types/editor';
import { getElementCenter, getHexagonPoints, sanitizeSvgId } from './elements';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function claimUniqueId(rawId: string, usedIds: Set<string>): string {
  const base = sanitizeSvgId(rawId);
  let candidate = base;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${counter++}`;
  }
  usedIds.add(candidate);
  return candidate;
}

function elementToSvgMarkup(
  el: FloorElement,
  ppm: number,
  usedIds: Set<string>,
): string {
  const id = claimUniqueId(el.id, usedIds);
  const center = getElementCenter(el);
  const cxPx = +(center.x * ppm).toFixed(2);
  const cyPx = +(center.y * ppm).toFixed(2);
  const transformAttr = el.rotation
    ? ` transform="rotate(${el.rotation} ${cxPx} ${cyPx})"`
    : '';

  const fillAttr = el.fillOpacity > 0 ? el.fill : 'none';
  const fillOpacityAttr =
    el.fillOpacity > 0 ? ` fill-opacity="${el.fillOpacity}"` : '';
  const dashAttr = el.strokeDasharray
    ? ` stroke-dasharray="${el.strokeDasharray}"`
    : '';
  const strokeAttrs = `stroke="${el.stroke}" stroke-width="${el.strokeWidth}"${dashAttr} fill="${fillAttr}"${fillOpacityAttr}`;

  switch (el.type) {
    case 'rect-room': {
      const x = +(el.x * ppm).toFixed(2);
      const y = +(el.y * ppm).toFixed(2);
      const w = +(el.width * ppm).toFixed(2);
      const h = +(el.height * ppm).toFixed(2);
      const labelMarkup = el.label
        ? `\n    <text id="${id}-label" x="${+(x + w / 2).toFixed(2)}" y="${+(y + h / 2).toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-size="${el.labelSize ?? 13}" fill="${el.labelColor ?? '#1e293b'}" font-family="system-ui, -apple-system, sans-serif">${escapeXml(el.label)}</text>`
        : '';
      return `  <g id="${id}" data-type="rect-room"${transformAttr}>\n    <rect id="${id}-shape" x="${x}" y="${y}" width="${w}" height="${h}" ${strokeAttrs} />${labelMarkup}\n  </g>`;
    }

    case 'hex-room': {
      const pts = getHexagonPoints(el.radius * ppm)
        .map(
          (p) => `${+(el.x * ppm + p.x).toFixed(2)},${+(el.y * ppm + p.y).toFixed(2)}`,
        )
        .join(' ');
      const labelMarkup = el.label
        ? `\n    <text id="${id}-label" x="${+(el.x * ppm).toFixed(2)}" y="${+(el.y * ppm).toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-size="${el.labelSize ?? 13}" fill="${el.labelColor ?? '#1e293b'}" font-family="system-ui, -apple-system, sans-serif">${escapeXml(el.label)}</text>`
        : '';
      return `  <g id="${id}" data-type="hex-room"${transformAttr}>\n    <polygon id="${id}-shape" points="${pts}" ${strokeAttrs} />${labelMarkup}\n  </g>`;
    }

    case 'custom-shape':
    case 'floor-outline': {
      const pts = el.points
        .map(
          (p) =>
            `${+((el.x + p.x) * ppm).toFixed(2)},${+((el.y + p.y) * ppm).toFixed(2)}`,
        )
        .join(' ');
      const labelMarkup = el.label
        ? `\n    <text id="${id}-label" x="${cxPx}" y="${cyPx}" text-anchor="middle" dominant-baseline="central" font-size="${el.labelSize ?? 13}" fill="${el.labelColor ?? '#0f172a'}" font-family="system-ui, -apple-system, sans-serif">${escapeXml(el.label)}</text>`
        : '';
      const isClosed = el.closed !== false;
      const shapeTag = isClosed
        ? `<polygon id="${id}-shape" points="${pts}" stroke-linejoin="round" ${strokeAttrs} />`
        : `<polyline id="${id}-shape" points="${pts}" stroke-linecap="round" stroke-linejoin="round" ${strokeAttrs} />`;
      return `  <g id="${id}" data-type="${el.type}"${transformAttr}>\n    ${shapeTag}${labelMarkup}\n  </g>`;
    }

    case 'wall-line': {
      const x1 = +(el.x * ppm).toFixed(2);
      const y1 = +(el.y * ppm).toFixed(2);
      const x2 = +((el.x + el.dx) * ppm).toFixed(2);
      const y2 = +((el.y + el.dy) * ppm).toFixed(2);
      return `  <line id="${id}" data-type="wall-line"${transformAttr} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}"${dashAttr} stroke-linecap="round" />`;
    }

    case 'point-light': {
      const r = +Math.max(4, el.radius * ppm).toFixed(2);
      return `  <circle id="${id}" data-type="point-light" cx="${+(el.x * ppm).toFixed(2)}" cy="${+(el.y * ppm).toFixed(2)}" r="${r}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}" fill="${el.fill}" fill-opacity="${el.fillOpacity}" />`;
    }

    case 'linear-light': {
      const w = +(el.length * ppm).toFixed(2);
      const h = +(el.thickness * ppm).toFixed(2);
      const x = +(el.x * ppm - w / 2).toFixed(2);
      const y = +(el.y * ppm - h / 2).toFixed(2);
      const rx = +(h / 2).toFixed(2);
      return `  <rect id="${id}" data-type="linear-light"${transformAttr} x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ry="${rx}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}" fill="${el.fill}" fill-opacity="${el.fillOpacity}" />`;
    }

    case 'door': {
      const w = el.width * ppm;
      const x = +(el.x * ppm).toFixed(2);
      const y = +(el.y * ppm).toFixed(2);
      const dir = el.flip ? -1 : 1;
      const leafX = +(x + w * 0.72).toFixed(2);
      const leafY = +(y - dir * w * 0.72).toFixed(2);
      return `  <g id="${id}" data-type="door"${transformAttr}>
    <line x1="${x}" y1="${y - 4}" x2="${x}" y2="${y + 4}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" />
    <line x1="${+(x + w).toFixed(2)}" y1="${y - 4}" x2="${+(x + w).toFixed(2)}" y2="${y + 4}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" />
    <line x1="${x}" y1="${y}" x2="${leafX}" y2="${leafY}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}" stroke-linecap="round" />
  </g>`;
    }

    case 'text': {
      return `  <text id="${id}" data-type="text"${transformAttr} x="${+(el.x * ppm).toFixed(2)}" y="${+(el.y * ppm).toFixed(2)}" text-anchor="middle" dominant-baseline="central" font-size="${el.fontSize}" font-weight="${el.fontWeight ?? 'medium'}" fill="${el.color}" font-family="system-ui, -apple-system, sans-serif">${escapeXml(el.text)}</text>`;
    }
  }
}

export function generateCleanSvg(
  config: CanvasConfig,
  layers: LayerConfig[],
  elements: FloorElement[],
  backgroundImageUrl?: string | null,
  bgScale = 1,
  bgOffset = { x: 0, y: 0 },
): string {
  const ppm = config.pixelsPerMeter;
  const widthPx = config.widthMeters * ppm;
  const heightPx = config.heightMeters * ppm;

  const layerMap = new Map(layers.map((l) => [l.id, l]));
  const layerOrder = ['zones', 'floor', 'lighting', 'labels'];
  const visibleElements = [...elements]
    .filter((el) => {
      const layer = layerMap.get(el.layer);
      if (layer && !layer.visible) return false;
      return el.visible !== false;
    })
    .sort((a, b) => layerOrder.indexOf(a.layer) - layerOrder.indexOf(b.layer));

  const bgMarkup = backgroundImageUrl
    ? `\n  <image id="background-image" href="${backgroundImageUrl}" x="${+(bgOffset.x * ppm).toFixed(2)}" y="${+(bgOffset.y * ppm).toFixed(2)}" width="${+(widthPx * bgScale).toFixed(2)}" height="${+(heightPx * bgScale).toFixed(2)}" preserveAspectRatio="xMidYMid meet" />`
    : '';

  const usedIds = new Set<string>();
  const body = visibleElements
    .map((el) => elementToSvgMarkup(el, ppm, usedIds))
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">\n  <rect id="canvas-bg" width="${widthPx}" height="${heightPx}" fill="#ffffff" />${bgMarkup}\n${body}\n</svg>\n`;
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
