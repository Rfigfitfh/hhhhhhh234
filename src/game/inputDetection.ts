import { ActiveInputDevice } from './types';

export interface DeviceDetectionEnv {
  userAgent: string;
  platform?: string;
  maxTouchPoints: number;
  coarsePointer: boolean;
  hasGamepad?: boolean;
  hasTouchStartEvent?: boolean;
}

const TV_UA_PATTERN =
  /\bAFT[A-Z0-9]*\b|Fire\s*TV|Android\s*TV|Leanback|GoogleTV|SMART-TV|SmartTV|AppleTV|Tizen|Web0S|webOS|BRAVIA|CrKey|Roku|Xbox|PlayStation|\bTV\b/i;

const FIRE_TABLET_PATTERN = /\bKF[A-Z0-9]+\b/i;

const MOBILE_OR_TABLET_UA_PATTERN =
  /Android|iPhone|iPad|iPod|Mobile|Tablet|IEMobile|Windows\s*Phone|Kindle|\bKF[A-Z0-9]+\b|PlayBook|BB10|Opera\s*Mini/i;

export const SYNTHETIC_MOUSEMOVE_GUARD_MS = 750;

export function isTvUserAgent(userAgent: string): boolean {
  const ua = userAgent || '';
  if (TV_UA_PATTERN.test(ua)) return true;
  // Amazon Silk without a Fire Tablet model ID (KF...) or Mobile token is typically Fire TV.
  if (/\bSilk\b/i.test(ua) && !FIRE_TABLET_PATTERN.test(ua) && !/\bMobile\b/i.test(ua)) {
    return true;
  }
  return false;
}

export function isMobileOrTabletUserAgent(
  userAgent: string,
  platform?: string,
  maxTouchPoints = 0
): boolean {
  const ua = userAgent || '';
  if (isTvUserAgent(ua)) return false;
  if (MOBILE_OR_TABLET_UA_PATTERN.test(ua)) return true;
  // iPadOS 13+ reports a desktop MacIntel platform with multi-touch support.
  if (platform === 'MacIntel' && maxTouchPoints > 1) return true;
  return false;
}

export function isTouchFirstMobileOrTablet(env: DeviceDetectionEnv): boolean {
  if (isTvUserAgent(env.userAgent)) return false;
  const hasTouch = env.maxTouchPoints > 0;
  if (!hasTouch) return false;
  const mobileOrTablet = isMobileOrTabletUserAgent(
    env.userAgent,
    env.platform,
    env.maxTouchPoints
  );
  return env.coarsePointer && mobileOrTablet;
}

export function shouldEnableTouchOnTouchStart(env: DeviceDetectionEnv): boolean {
  if (isTvUserAgent(env.userAgent)) return false;
  return (
    isMobileOrTabletUserAgent(env.userAgent, env.platform, env.maxTouchPoints) ||
    env.coarsePointer ||
    env.maxTouchPoints > 0
  );
}

export function detectInitialActiveInput(env: DeviceDetectionEnv): ActiveInputDevice {
  if (isTvUserAgent(env.userAgent)) return 'fire_tv';
  if (env.hasGamepad) return 'gamepad';
  if (isTouchFirstMobileOrTablet(env)) return 'touch';
  return 'pc';
}

export function isSyntheticMouseMove(
  nowMs: number,
  lastTouchMs: number,
  firesTouchEvents = false
): boolean {
  if (firesTouchEvents) return true;
  return lastTouchMs > 0 && nowMs - lastTouchMs < SYNTHETIC_MOUSEMOVE_GUARD_MS;
}

export function isTvRemoteKey(key: string): boolean {
  return (
    key === 'MediaPlayPause' ||
    key === 'Select' ||
    key === 'BrowserBack' ||
    key === 'GoBack' ||
    key === 'Back'
  );
}

export function readBrowserDetectionEnv(): DeviceDetectionEnv {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: '',
      platform: '',
      maxTouchPoints: 0,
      coarsePointer: false,
      hasGamepad: false,
      hasTouchStartEvent: false,
    };
  }

  let coarsePointer = false;
  try {
    coarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  } catch {
    coarsePointer = false;
  }

  let hasGamepad = false;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    hasGamepad = Boolean(pads && Array.from(pads).some(Boolean));
  } catch {
    hasGamepad = false;
  }

  return {
    userAgent: navigator.userAgent || '',
    platform: navigator.platform || '',
    maxTouchPoints: Number(navigator.maxTouchPoints || 0),
    coarsePointer,
    hasGamepad,
    hasTouchStartEvent: 'ontouchstart' in window,
  };
}
