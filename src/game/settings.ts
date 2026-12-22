import { ControlMode, GameDifficulty } from './types';

export interface GameSettings {
  masterVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  mouseSensitivity: number; // 0.3..2.5
  controlMode: ControlMode;
  difficulty: GameDifficulty;
}

export const SETTINGS_STORAGE_KEY = 'hollow_house_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.85,
  sfxVolume: 0.9,
  musicVolume: 0.75,
  mouseSensitivity: 1.0,
  controlMode: 'auto',
  difficulty: 'easy',
};

const VALID_CONTROL_MODES: ReadonlySet<ControlMode> = new Set([
  'auto',
  'pc',
  'touch',
  'gamepad',
  'fire_tv',
]);

const VALID_DIFFICULTIES: ReadonlySet<GameDifficulty> = new Set(['easy', 'hard']);

function clamp01(val: unknown, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(0, Math.min(1, n));
}

function clampSens(val: unknown, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(0.3, Math.min(2.5, n));
}

function sanitizeControlMode(val: unknown, fallback: ControlMode): ControlMode {
  return typeof val === 'string' && VALID_CONTROL_MODES.has(val as ControlMode)
    ? (val as ControlMode)
    : fallback;
}

function sanitizeDifficulty(val: unknown, fallback: GameDifficulty): GameDifficulty {
  return typeof val === 'string' && VALID_DIFFICULTIES.has(val as GameDifficulty)
    ? (val as GameDifficulty)
    : fallback;
}

export function sanitizeSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  return {
    masterVolume: clamp01(raw.masterVolume, DEFAULT_SETTINGS.masterVolume),
    sfxVolume: clamp01(raw.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    musicVolume: clamp01(raw.musicVolume, DEFAULT_SETTINGS.musicVolume),
    mouseSensitivity: clampSens(raw.mouseSensitivity, DEFAULT_SETTINGS.mouseSensitivity),
    controlMode: sanitizeControlMode(raw.controlMode, DEFAULT_SETTINGS.controlMode),
    difficulty: sanitizeDifficulty(raw.difficulty, DEFAULT_SETTINGS.difficulty),
  };
}

export function loadSettings(): GameSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_SETTINGS };
    }
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return sanitizeSettings(parsed);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): GameSettings {
  const clean = sanitizeSettings(settings);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
  return clean;
}
