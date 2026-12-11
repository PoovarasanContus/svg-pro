export type ToolType =
  | 'select'
  | 'rect-room'
  | 'hex-room'
  | 'custom-shape'
  | 'floor-outline'
  | 'wall-line'
  | 'point-light'
  | 'linear-light'
  | 'door'
  | 'text';

export type LayerId = 'floor' | 'zones' | 'lighting' | 'labels';

export interface Point {
  x: number;
  y: number;
}

export interface LayerConfig {
  id: LayerId;
  name: string;
  visible: boolean;
  locked: boolean;
}

export interface CanvasConfig {
  widthMeters: number;
  heightMeters: number;
  gridStepMeters: number;
  pixelsPerMeter: number;
  showGrid: boolean;
  snapToGrid: boolean;
}

export interface BaseElement {
  id: string;
  layer: LayerId;
  x: number;
  y: number;
  rotation: number;
  stroke: string;
  strokeWidth: number;
  strokeDasharray?: string;
  fill: string;
  fillOpacity: number;
  locked?: boolean;
  visible?: boolean;
}

export interface RectRoomElement extends BaseElement {
  type: 'rect-room';
  width: number;
  height: number;
  label?: string;
  labelSize?: number;
  labelColor?: string;
}

export interface HexRoomElement extends BaseElement {
  type: 'hex-room';
  radius: number;
  label?: string;
  labelSize?: number;
  labelColor?: string;
}

export interface PolygonElement extends BaseElement {
  type: 'custom-shape' | 'floor-outline';
  /** Vertices in meters relative to (x, y) */
  points: Point[];
  closed?: boolean;
  label?: string;
  labelSize?: number;
  labelColor?: string;
}

export interface WallLineElement extends BaseElement {
  type: 'wall-line';
  /** End point in meters relative to (x, y) */
  dx: number;
  dy: number;
}

export interface PointLightElement extends BaseElement {
  type: 'point-light';
  radius: number;
}

export interface LinearLightElement extends BaseElement {
  type: 'linear-light';
  length: number;
  thickness: number;
}

export interface DoorElement extends BaseElement {
  type: 'door';
  width: number;
  flip?: boolean;
}

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontSize: number;
  color: string;
  fontWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
}

export type FloorElement =
  | RectRoomElement
  | HexRoomElement
  | PolygonElement
  | WallLineElement
  | PointLightElement
  | LinearLightElement
  | DoorElement
  | TextElement;

