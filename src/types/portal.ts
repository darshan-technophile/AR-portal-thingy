export type PortalShape = 'circle' | 'hexagon' | 'star';

export type PortalEffect =
  | 'invisibility'
  | 'swirl'
  | 'thermal'
  | 'pixelation'
  | 'neon'
  | 'grayscale';

export type HandRole = 'left' | 'right';

export type DetectedGesture =
  | 'none'
  | 'pinch'
  | 'open_palm'
  | 'one_finger'
  | 'two_fingers'
  | 'three_fingers'
  | 'four_fingers'
  | 'fist';

export interface PortalState {
  id: 'A' | 'B';
  label: string;
  /** Normalized center X in [0, 1] viewport space */
  x: number;
  /** Normalized center Y in [0, 1] viewport space */
  y: number;
  /** Normalized radius relative to canvas min dimension */
  radius: number;
  shape: PortalShape;
  effect: PortalEffect;
  intensity: number;
  active: boolean;
  locked: boolean;
  accentHex: string;
  accentRgb: [number, number, number];
}

export interface HandLandmarkPoint {
  x: number;
  y: number;
  z: number;
}

export interface TrackedHandInfo {
  portalId: 'A' | 'B';
  handedness: string;
  landmarks: HandLandmarkPoint[];
  centerX: number;
  centerY: number;
  pinchDistance: number;
  normalizedPinch: number;
  gesture: DetectedGesture;
  dwellProgress: number;
  dwellLabel: string | null;
}

export interface ShapeOption {
  id: PortalShape;
  label: string;
  gestureHint: string;
}

export interface EffectOption {
  id: PortalEffect;
  label: string;
  shortDesc: string;
}

export const PORTAL_SHAPES: ShapeOption[] = [
  { id: 'circle', label: 'Circle', gestureHint: '1 finger' },
  { id: 'hexagon', label: 'Hexagon', gestureHint: '2 fingers' },
  { id: 'star', label: 'Star', gestureHint: '3 fingers' },
];

export const PORTAL_EFFECTS: EffectOption[] = [
  {
    id: 'invisibility',
    label: 'Background Reveal',
    shortDesc: 'Reveals stored background plate for invisibility cloak',
  },
  {
    id: 'swirl',
    label: 'Swirl',
    shortDesc: 'Polar vortex distortion with chromatic shear',
  },
  {
    id: 'thermal',
    label: 'Thermal Vision',
    shortDesc: 'Infrared ironbow luminance mapping',
  },
  {
    id: 'pixelation',
    label: 'Pixelation',
    shortDesc: 'Quantized square mosaic sampling grid',
  },
  {
    id: 'neon',
    label: 'Neon Edge',
    shortDesc: 'Sobel gradient edge contour illumination',
  },
  {
    id: 'grayscale',
    label: 'Grayscale',
    shortDesc: 'High-contrast monochrome luminance filter',
  },
];

export const SHAPE_TO_INDEX: Record<PortalShape, number> = {
  circle: 0,
  hexagon: 1,
  star: 2,
};

export const EFFECT_TO_INDEX: Record<PortalEffect, number> = {
  invisibility: 0,
  swirl: 1,
  thermal: 2,
  pixelation: 3,
  neon: 4,
  grayscale: 5,
};
