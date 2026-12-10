import type { CanvasConfig, LayerConfig, ToolType } from '../types/editor';

export interface ToolItem {
  id: ToolType;
  label: string;
  category: 'draw' | 'lighting' | 'other';
  draggable: boolean;
  hint: string;
}

export const TOOL_ITEMS: ToolItem[] = [
  {
    id: 'select',
    label: 'Select & move',
    category: 'draw',
    draggable: false,
    hint: 'Click to select, drag to move or resize',
  },
  {
    id: 'rect-room',
    label: 'Rectangle room',
    category: 'draw',
    draggable: true,
    hint: 'Drag onto grid or click to place a room',
  },
  {
    id: 'hex-room',
    label: 'Hexagon room',
    category: 'draw',
    draggable: true,
    hint: 'Drag onto grid or click to place a hexagon room',
  },
  {
    id: 'custom-shape',
    label: 'Custom shape',
    category: 'draw',
    draggable: true,
    hint: 'Click points on grid to draw polygon (double-click to finish)',
  },
  {
    id: 'floor-outline',
    label: 'Floor outline',
    category: 'draw',
    draggable: false,
    hint: 'Click points on grid to draw outer floor boundary',
  },
  {
    id: 'wall-line',
    label: 'Wall / Line',
    category: 'draw',
    draggable: true,
    hint: 'Click & drag or click to place a partition wall line',
  },
  {
    id: 'point-light',
    label: 'Light',
    category: 'lighting',
    draggable: true,
    hint: 'Drag onto grid or click to place a point light',
  },
  {
    id: 'linear-light',
    label: 'Linear light',
    category: 'lighting',
    draggable: true,
    hint: 'Drag onto grid or click to place a linear light',
  },
  {
    id: 'door',
    label: 'Door',
    category: 'other',
    draggable: true,
    hint: 'Drag onto grid or click to place a door',
  },
  {
    id: 'text',
    label: 'Text label',
    category: 'other',
    draggable: true,
    hint: 'Drag onto grid or click to add a text label',
  },
];

export const DEFAULT_CANVAS_CONFIG: CanvasConfig = {
  widthMeters: 40,
  heightMeters: 28,
  gridStepMeters: 1,
  pixelsPerMeter: 24,
  showGrid: true,
  snapToGrid: true,
};

export const DEFAULT_LAYERS: LayerConfig[] = [
  { id: 'zones', name: 'Zones & Regions', visible: true, locked: false },
  { id: 'floor', name: 'Floor & Rooms', visible: true, locked: false },
  { id: 'lighting', name: 'Lighting', visible: true, locked: false },
  { id: 'labels', name: 'Text Labels', visible: true, locked: false },
];

