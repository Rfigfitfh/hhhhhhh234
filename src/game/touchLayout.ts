export type TouchControlId =
  | 'move'
  | 'look'
  | 'sprint'
  | 'crouch'
  | 'use'
  | 'throw'
  | 'drop';

export interface TouchControlPos {
  x: number; // normalized viewport center X (0..1)
  y: number; // normalized viewport center Y (0..1)
}

export interface TouchLayoutConfig {
  positions: Record<TouchControlId, TouchControlPos>;
  buttonScale: number; // 0.7..1.4
  opacity: number; // 0.25..1.0
  lookSensitivity: number; // 0.3..2.5
}

export interface TouchControlMeta {
  id: TouchControlId;
  label: string;
  baseSize: number; // px diameter at buttonScale = 1.0
}

export const TOUCH_LAYOUT_STORAGE_KEY = 'undead_manor_touch_layout_v1';

export const TOUCH_CONTROL_IDS: readonly TouchControlId[] = [
  'move',
  'look',
  'sprint',
  'crouch',
  'use',
  'throw',
  'drop',
];

export const TOUCH_CONTROL_META: Record<TouchControlId, TouchControlMeta> = {
  move: { id: 'move', label: 'Move Stick', baseSize: 108 },
  look: { id: 'look', label: 'Look Pad', baseSize: 78 },
  sprint: { id: 'sprint', label: 'Sprint', baseSize: 52 },
  crouch: { id: 'crouch', label: 'Crouch', baseSize: 52 },
  use: { id: 'use', label: 'Use', baseSize: 64 },
  throw: { id: 'throw', label: 'Throw', baseSize: 52 },
  drop: { id: 'drop', label: 'Drop', baseSize: 48 },
};

export const MIN_BUTTON_SCALE = 0.7;
export const MAX_BUTTON_SCALE = 1.4;
export const MIN_TOUCH_OPACITY = 0.25;
export const MAX_TOUCH_OPACITY = 1.0;
export const MIN_TOUCH_SENSITIVITY = 0.3;
export const MAX_TOUCH_SENSITIVITY = 2.5;

/**
 * Ergonomic non-overlapping survival-horror thumb-arc layout tuned for mobile
 * landscape (667x375 through tablets) with generous spacing between Move/Sprint
 * on the left and Use/Crouch/Drop/Throw/Look on the right.
 */
export const DEFAULT_TOUCH_LAYOUT: TouchLayoutConfig = {
  positions: {
    move: { x: 0.13, y: 0.77 },
    sprint: { x: 0.24, y: 0.56 },
    use: { x: 0.89, y: 0.79 },
    crouch: { x: 0.76, y: 0.84 },
    drop: { x: 0.69, y: 0.67 },
    throw: { x: 0.77, y: 0.50 },
    look: { x: 0.90, y: 0.51 },
  },
  buttonScale: 1.0,
  opacity: 0.88,
  lookSensitivity: 1.0,
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return clamp(n, min, max);
}

export function cloneTouchLayout(layout: TouchLayoutConfig): TouchLayoutConfig {
  const positions = {} as Record<TouchControlId, TouchControlPos>;
  for (const id of TOUCH_CONTROL_IDS) {
    positions[id] = { x: layout.positions[id].x, y: layout.positions[id].y };
  }
  return {
    positions,
    buttonScale: layout.buttonScale,
    opacity: layout.opacity,
    lookSensitivity: layout.lookSensitivity,
  };
}

export function clampTouchControlPos(
  pos: TouchControlPos,
  controlId: TouchControlId,
  buttonScale: number,
  viewportW: number,
  viewportH: number,
  edgeMarginPx = 8
): TouchControlPos {
  const safeW = Math.max(320, viewportW);
  const safeH = Math.max(240, viewportH);
  const radius = (TOUCH_CONTROL_META[controlId].baseSize * buttonScale) / 2;
  const minX = Math.min(0.45, (radius + edgeMarginPx) / safeW);
  const maxX = Math.max(0.55, 1 - (radius + edgeMarginPx) / safeW);
  const minY = Math.min(0.45, (radius + edgeMarginPx) / safeH);
  const maxY = Math.max(0.55, 1 - (radius + edgeMarginPx) / safeH);
  return {
    x: clamp(pos.x, minX, maxX),
    y: clamp(pos.y, minY, maxY),
  };
}

export function sanitizeTouchLayout(
  raw: Partial<TouchLayoutConfig> | null | undefined
): TouchLayoutConfig {
  if (!raw || typeof raw !== 'object') return cloneTouchLayout(DEFAULT_TOUCH_LAYOUT);

  const rawPos = (raw.positions && typeof raw.positions === 'object' ? raw.positions : {}) as Partial<
    Record<TouchControlId, Partial<TouchControlPos>>
  >;
  const positions = {} as Record<TouchControlId, TouchControlPos>;
  for (const id of TOUCH_CONTROL_IDS) {
    const def = DEFAULT_TOUCH_LAYOUT.positions[id];
    const entry = rawPos[id];
    positions[id] = {
      x: clampFinite(entry?.x, 0.04, 0.96, def.x),
      y: clampFinite(entry?.y, 0.06, 0.95, def.y),
    };
  }

  return {
    positions,
    buttonScale: clampFinite(
      raw.buttonScale,
      MIN_BUTTON_SCALE,
      MAX_BUTTON_SCALE,
      DEFAULT_TOUCH_LAYOUT.buttonScale
    ),
    opacity: clampFinite(
      raw.opacity,
      MIN_TOUCH_OPACITY,
      MAX_TOUCH_OPACITY,
      DEFAULT_TOUCH_LAYOUT.opacity
    ),
    lookSensitivity: clampFinite(
      raw.lookSensitivity,
      MIN_TOUCH_SENSITIVITY,
      MAX_TOUCH_SENSITIVITY,
      DEFAULT_TOUCH_LAYOUT.lookSensitivity
    ),
  };
}

export function loadTouchLayout(): TouchLayoutConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return cloneTouchLayout(DEFAULT_TOUCH_LAYOUT);
    }
    const raw = window.localStorage.getItem(TOUCH_LAYOUT_STORAGE_KEY);
    if (!raw) return cloneTouchLayout(DEFAULT_TOUCH_LAYOUT);
    const parsed = JSON.parse(raw) as Partial<TouchLayoutConfig>;
    return sanitizeTouchLayout(parsed);
  } catch {
    return cloneTouchLayout(DEFAULT_TOUCH_LAYOUT);
  }
}

export function saveTouchLayout(layout: TouchLayoutConfig): TouchLayoutConfig {
  const clean = sanitizeTouchLayout(layout);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TOUCH_LAYOUT_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota / privacy restrictions
  }
  return clean;
}

export function resetTouchLayout(): TouchLayoutConfig {
  const clean = cloneTouchLayout(DEFAULT_TOUCH_LAYOUT);
  saveTouchLayout(clean);
  return clean;
}

/**
 * Checks whether any two circular controls overlap on a given viewport size.
 * Returns pairs of overlapping control IDs (empty array = zero overlap).
 */
export function findOverlappingControls(
  layout: TouchLayoutConfig,
  viewportW: number,
  viewportH: number,
  minGapPx = 0
): Array<[TouchControlId, TouchControlId]> {
  const overlaps: Array<[TouchControlId, TouchControlId]> = [];
  for (let i = 0; i < TOUCH_CONTROL_IDS.length; i++) {
    const idA = TOUCH_CONTROL_IDS[i];
    const pA = layout.positions[idA];
    const rA = (TOUCH_CONTROL_META[idA].baseSize * layout.buttonScale) / 2;
    const ax = pA.x * viewportW;
    const ay = pA.y * viewportH;

    for (let j = i + 1; j < TOUCH_CONTROL_IDS.length; j++) {
      const idB = TOUCH_CONTROL_IDS[j];
      const pB = layout.positions[idB];
      const rB = (TOUCH_CONTROL_META[idB].baseSize * layout.buttonScale) / 2;
      const bx = pB.x * viewportW;
      const by = pB.y * viewportH;

      const dist = Math.hypot(ax - bx, ay - by);
      if (dist < rA + rB + minGapPx) {
        overlaps.push([idA, idB]);
      }
    }
  }
  return overlaps;
}
