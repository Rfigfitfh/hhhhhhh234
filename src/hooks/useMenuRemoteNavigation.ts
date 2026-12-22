import { useEffect } from 'react';

interface UseMenuRemoteNavigationOptions {
  enabled: boolean;
  onBack?: () => void;
}

function getFocusableElements(): HTMLElement[] {
  const nodes = Array.from(
    document.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'
    )
  );
  return nodes.filter((el) => {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  });
}

function stepFocus(delta: number): void {
  const items = getFocusableElements();
  if (items.length === 0) return;
  const active = document.activeElement as HTMLElement | null;
  const idx = active ? items.indexOf(active) : -1;
  if (idx < 0) {
    items[0].focus();
    return;
  }
  const next = (idx + delta + items.length) % items.length;
  items[next].focus();
}

function adjustFocusedRange(dir: -1 | 1): boolean {
  const active = document.activeElement as HTMLInputElement | null;
  if (!active || active.tagName !== 'INPUT' || active.type !== 'range') return false;
  const min = Number(active.min || '0');
  const max = Number(active.max || '100');
  const step = Math.max(1, Number(active.step || '1'));
  const spanStep = Math.max(step, Math.round((max - min) / 20));
  const cur = Number(active.value || String(min));
  const next = Math.max(min, Math.min(max, cur + dir * spanStep));
  if (next === cur) return true;
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (nativeSetter) {
    nativeSetter.call(active, String(next));
  } else {
    active.value = String(next);
  }
  active.dispatchEvent(new Event('input', { bubbles: true }));
  active.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

function activateFocusedElement(): void {
  const active = document.activeElement as HTMLElement | null;
  if (active && active !== document.body) {
    active.click();
    return;
  }
  const items = getFocusableElements();
  const preferred = items.find((el) => el.dataset.start === 'true') ?? items[0];
  preferred?.click();
}

/**
 * Enables Amazon Fire TV Stick Remote D-Pad and Bluetooth/USB Gamepad navigation
 * across title menus, settings, modals, pause menu, and game-over screens.
 */
export function useMenuRemoteNavigation({ enabled, onBack }: UseMenuRemoteNavigationOptions): void {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inTextField =
        target &&
        (target.tagName === 'TEXTAREA' ||
          (target.tagName === 'INPUT' && (target as HTMLInputElement).type !== 'range'));
      if (inTextField) {
        if (e.key === 'Escape' && onBack) {
          e.preventDefault();
          onBack();
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepFocus(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepFocus(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (!adjustFocusedRange(1)) stepFocus(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!adjustFocusedRange(-1)) stepFocus(-1);
      } else if (e.key === 'Select') {
        e.preventDefault();
        activateFocusedElement();
      } else if (
        (e.key === 'BrowserBack' || e.key === 'Backspace' || e.key === 'Escape') &&
        onBack
      ) {
        e.preventDefault();
        onBack();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    let rafId = 0;
    let lastNavMs = 0;
    const prevBtns: boolean[] = [];
    const pollGamepad = () => {
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads?.[0];
      if (pad) {
        const now = performance.now();
        const axX = pad.axes[0] ?? 0;
        const axY = pad.axes[1] ?? 0;
        const dUp = Boolean(pad.buttons[12]?.pressed) || axY < -0.55;
        const dDown = Boolean(pad.buttons[13]?.pressed) || axY > 0.55;
        const dLeft = Boolean(pad.buttons[14]?.pressed) || axX < -0.55;
        const dRight = Boolean(pad.buttons[15]?.pressed) || axX > 0.55;

        if ((dUp || dDown || dLeft || dRight) && now - lastNavMs > 190) {
          lastNavMs = now;
          if (dDown) stepFocus(1);
          else if (dUp) stepFocus(-1);
          else if (dRight && !adjustFocusedRange(1)) stepFocus(1);
          else if (dLeft && !adjustFocusedRange(-1)) stepFocus(-1);
        }

        const btnA = Boolean(pad.buttons[0]?.pressed);
        const btnB = Boolean(pad.buttons[1]?.pressed);
        if (btnA && !prevBtns[0]) activateFocusedElement();
        if (btnB && !prevBtns[1] && onBack) onBack();
        prevBtns[0] = btnA;
        prevBtns[1] = btnB;
      }
      rafId = requestAnimationFrame(pollGamepad);
    };
    rafId = requestAnimationFrame(pollGamepad);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      cancelAnimationFrame(rafId);
    };
  }, [enabled, onBack]);
}
