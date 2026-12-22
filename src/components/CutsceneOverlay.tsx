import React from 'react';
import { FastForward } from 'lucide-react';
import { CutsceneStage } from '../game/types';

interface CutsceneOverlayProps {
  stage: CutsceneStage;
  blink: number;
  subtitle: string;
  onSkip: () => void;
}

export const CutsceneOverlay: React.FC<CutsceneOverlayProps> = ({
  stage,
  blink,
  subtitle,
  onSkip,
}) => {
  const clampedBlink = Math.max(0, Math.min(1, blink));
  const lidHeightPct = clampedBlink * 38;
  const doubleVisionAlpha = stage === 'waking' ? 0.24 : stage === 'turning' ? 0.12 : 0;

  return (
    <div
      data-testid="cutscene-overlay"
      data-stage={stage}
      className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none overflow-hidden"
    >
      {/* Top & bottom blinking eyelid shutters */}
      <div
        className="fixed top-0 left-0 right-0 bg-[#020305] transition-[height] duration-75 pointer-events-none z-10"
        style={{ height: `${lidHeightPct}%` }}
      />
      <div
        className="fixed bottom-0 left-0 right-0 bg-[#020305] transition-[height] duration-75 pointer-events-none z-10"
        style={{ height: `${lidHeightPct}%` }}
      />

      {/* Peripheral dizzy / double-vision vignette during wakeup (no backdrop-blur) */}
      {doubleVisionAlpha > 0 && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            background: `radial-gradient(ellipse at center, transparent 42%, rgba(18, 8, 10, ${doubleVisionAlpha.toFixed(
              2
            )}) 86%, rgba(3, 4, 7, 0.9) 100%)`,
          }}
        />
      )}

      {/* Top bar with title & Skip Cutscene button */}
      <div className="relative z-20 h-14 sm:h-16 bg-gradient-to-b from-[#020305] to-transparent flex items-center justify-between px-4 sm:px-8">
        <span className="text-[11px] sm:text-xs tracking-[0.22em] uppercase text-[#c5a36c] font-medium truncate">
          The 5th Day: Undead Manor
        </span>
        <button
          type="button"
          data-testid="skip-cutscene-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onSkip();
          }}
          className="pointer-events-auto flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold tracking-wide text-[#f2ece3] bg-[#121620]/90 hover:bg-[#8f2622] border border-white/18 rounded-md transition-colors cursor-pointer"
        >
          <FastForward className="w-4 h-4" />
          <span>Skip Cutscene</span>
        </button>
      </div>

      {/* Cinematic subtitle block */}
      <div className="relative z-20 pb-8 sm:pb-12 px-6 bg-gradient-to-t from-[#020305]/92 via-[#020305]/60 to-transparent text-center">
        <p className="text-xs tracking-[0.22em] uppercase text-[#c7746e] mb-1.5">
          Day 1 · Master Bedroom
        </p>
        <p className="font-display text-xl sm:text-3xl text-[#f2ece3] max-w-2xl mx-auto">
          {subtitle || 'Cold floorboards beneath you...'}
        </p>
      </div>
    </div>
  );
};
