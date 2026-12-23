import React from 'react';
import { Volume2, VolumeX, Pause } from 'lucide-react';
import { countClearedLocks, countTrainEscapeParts, ITEM_LABELS } from '../game/rules';
import { GameHudState } from '../game/types';
import { ItemSvgIcon, PromptSvgIcon } from './ItemIcons';

interface GameHUDProps {
  hud: GameHudState;
  muted: boolean;
  touchActive: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onToggleTranquilizer: () => void;
  onThrow?: () => void;
  onRequestLock: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  touchActive,
  onToggleMute,
  onPause,
  onToggleTranquilizer,
  onThrow,
  onRequestLock,
}) => {
  const clearedLocks = countClearedLocks(hud.locks);
  const trainParts = countTrainEscapeParts(hud.trainEscape);
  const yardParts = Number(hud.yardGate.chainCut) + Number(hud.yardGate.padlockUnlocked);

  const bloodAlpha = Math.min(
    0.78,
    (hud.day - 1) * 0.07 +
      hud.stalkerProximity * 0.28 +
      (hud.stalkerState === 'CHASE' ? 0.22 : 0) +
      (hud.isEnraged ? 0.08 : 0) +
      hud.heartbeatPulse * 0.45
  );
  const ringScale = 1 + hud.noiseLevel * 1.45;
  const ringOpacity = Math.min(0.85, 0.12 + hud.noiseLevel * 0.8);

  return (
    <>
      {/* Top-Right Utility Controls — isolated above all HUD/touch layers */}
      <div
        data-testid="hud-top-right-controls"
        style={{ zIndex: 1000, pointerEvents: 'auto', touchAction: 'manipulation' }}
        className="fixed top-0 right-0 flex items-center gap-1.5 sm:gap-2 pt-[max(0.625rem,env(safe-area-inset-top))] pr-[max(0.625rem,env(safe-area-inset-right))] sm:pt-[max(1.25rem,env(safe-area-inset-top))] sm:pr-[max(1.25rem,env(safe-area-inset-right))] shrink-0"
      >
        <button
          type="button"
          data-testid="hud-mute-btn"
          tabIndex={-1}
          style={{ touchAction: 'manipulation' }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-md bg-[#0a0d13]/88 border border-white/15 text-[#d8d0c5] hover:text-white hover:border-white/30 transition-colors cursor-pointer pointer-events-auto"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          data-testid="hud-pause-btn"
          tabIndex={-1}
          style={{ touchAction: 'manipulation' }}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onPause();
          }}
          aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
          className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-md bg-[#0a0d13]/88 border border-white/15 text-[#d8d0c5] hover:text-white hover:border-white/30 transition-colors cursor-pointer pointer-events-auto"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      <div className="fixed inset-0 z-10 pointer-events-none">
        {/* Peripheral blood / heartbeat danger vignette */}
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-75"
          style={{
            background: `radial-gradient(circle at center, transparent ${
              hud.heartbeatPulse > 0.15 ? '42%' : '48%'
            }, rgba(138, 12, 16, ${bloodAlpha.toFixed(3)}) 100%)`,
          }}
        />

        {/* Top Perimeter Bar (Top-Left Info) */}
        <div className="flex items-start justify-between gap-2 p-2.5 sm:p-5 pr-24 sm:pr-32">
          {/* Top-Left: Game Title, Day, Current Room & 3 Escape Route Progress */}
          <div className="flex flex-col gap-0.5 bg-[#0a0d13]/85 border border-white/10 rounded-md px-2.5 py-1.5 sm:px-3 sm:py-2 shrink-0">
            <span className="text-[9px] sm:text-[10px] tracking-[0.2em] uppercase text-[#c5a36c] font-semibold leading-none mb-0.5">
              The 5th Day: Undead Manor
            </span>
            <div className="flex items-baseline gap-2 whitespace-nowrap">
              <span className="font-display text-lg sm:text-3xl font-semibold text-[#f2ece3] leading-none font-mono-num">
                Day {hud.day}
                <span className="text-xs sm:text-sm text-[#8d867d] font-normal">/{hud.maxDays}</span>
              </span>
              <span className="text-[11px] sm:text-xs text-[#c8b99c] font-medium truncate max-w-[110px] sm:max-w-none">
                {hud.currentRoomLabel}
              </span>
            </div>
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-[#9c9489] font-mono-num">
              <span>Door {clearedLocks}/3</span>
              <span aria-hidden="true">·</span>
              <span>Yard {yardParts}/2</span>
              <span aria-hidden="true">·</span>
              <span>Train {trainParts}/3</span>
            </div>
          </div>
        </div>

      {/* Zombie / Tunnel Monster Stun Countdowns & Enrage / Dog Alerts */}
      {hud.zombieStunSeconds > 0 && (
        <div className="fixed top-16 sm:top-5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-md bg-[#0e2229]/92 border border-[#45d3e6]/45 text-xs sm:text-sm font-semibold text-[#9beaf4] font-mono-num whitespace-nowrap">
          Zombie Stunned: {hud.zombieStunSeconds.toFixed(1)}s
        </div>
      )}

      {hud.undergroundStunSeconds > 0 && (
        <div className="fixed top-24 sm:top-14 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-md bg-[#0e2229]/92 border border-[#45d3e6]/45 text-xs font-semibold text-[#9beaf4] font-mono-num whitespace-nowrap">
          Tunnel Monster Stunned: {hud.undergroundStunSeconds.toFixed(1)}s
        </div>
      )}

      {hud.undergroundKilledToday && hud.currentRoomLabel === 'Underground Train Tunnel' && (
        <div className="fixed top-24 sm:top-14 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-md bg-[#11241a]/92 border border-[#4fd18b]/45 text-xs font-semibold text-[#a5f0c5] whitespace-nowrap">
          Tunnel Monster Eliminated (Safe Today)
        </div>
      )}

      {hud.isEnraged && (
        <div
          data-testid="enraged-badge"
          className="fixed top-16 sm:top-5 left-1/2 -translate-x-1/2 mt-8 sm:mt-10 px-3 py-1 rounded-md bg-[#340a0c]/92 border border-[#df4b42]/65 text-[11px] sm:text-xs font-bold tracking-wider uppercase text-[#ffcbc7] whitespace-nowrap"
        >
          ENRAGED — Zombie Hunting (+25% Speed)
        </div>
      )}

      {/* Guard Dog Alert */}
      {hud.guardDogBarking && (
        <div className="fixed top-28 sm:top-20 left-1/2 -translate-x-1/2 px-3 py-1 rounded-md bg-[#2b1010]/90 border border-[#df6a58]/50 text-xs font-semibold text-[#f8c1b6] whitespace-nowrap">
          Guard Dog Barking — Zombie Alerted!
        </div>
      )}

      {/* Ghost Room Request Badge */}
      {hud.ghostRequestActive && !hud.ghostQuestDone && (
        <div
          data-testid="ghost-request-badge"
          className="fixed top-16 sm:top-5 right-14 sm:right-28 flex items-center gap-2 px-2.5 py-1.5 rounded bg-[#0c1d24]/90 border border-[#6bd4e6]/45 text-[11px] font-medium text-[#b9f1fa]"
        >
          <ItemSvgIcon item="ghost_teddy" className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">Ghost wants Teddy</span>
        </div>
      )}

      {/* Start Room Locked Reminder */}
      {!hud.startRoomUnlocked && hud.currentRoomLabel === 'Master Bedroom' && (
        <div className="fixed top-16 sm:top-5 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-[#1b150e]/90 border border-[#c9a366]/40 text-[11px] font-medium text-[#e8d2ab] whitespace-nowrap">
          Door Locked — Search drawers inside
        </div>
      )}

      {/* Ephemeral Status Message */}
      {hud.statusMessage && (
        <div
          className={`fixed left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-md bg-[#0a0d13]/92 border border-[#c5a36c]/30 text-[11px] sm:text-sm text-[#f0e9df] tracking-wide text-center max-w-[92vw] leading-snug ${
            touchActive ? 'top-36 sm:top-24' : 'top-24'
          }`}
        >
          {hud.statusMessage}
        </div>
      )}

      {/* Hiding Banner */}
      {hud.isHiding && (
        <div className="fixed top-36 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[92vw]">
          <div className="px-4 py-1.5 rounded-md bg-[#090c11]/88 border border-white/15 text-xs text-[#cfc7bc] text-center">
            {hud.hidingLabel} · Press E or Use to leave
          </div>
          {hud.zombieSearchingNearby && (
            <div className="px-3.5 py-1 rounded-md bg-[#330b0d]/92 border border-[#e35c56]/75 text-xs font-semibold text-[#ffd1ce] tracking-wide text-center">
              Zombie Searching Nearby — DO NOT MOVE or EXIT!
            </div>
          )}
        </div>
      )}

      {/* Center Reticle + Sound/Noise Pulse Ring */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none">
        <div className="relative flex items-center justify-center w-12 h-12">
          <div
            className="absolute w-7 h-7 rounded-full border transition-transform duration-100"
            style={{
              transform: `scale(${ringScale.toFixed(3)})`,
              opacity: ringOpacity,
              borderColor:
                hud.noiseLevel > 0.55
                  ? 'rgba(218, 72, 62, 0.9)'
                  : 'rgba(226, 214, 194, 0.55)',
            }}
          />
          {hud.prompt ? (
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full border ${
                hud.prompt.locked
                  ? 'bg-[#2a1212]/85 border-[#c74944]/60 text-[#f2a6a3]'
                  : 'bg-[#0b0f16]/85 border-[#e2c286]/60 text-[#f5e7cb]'
              }`}
            >
              <PromptSvgIcon icon={hud.prompt.icon} className="w-4 h-4" />
            </div>
          ) : (
            <div className="w-1.5 h-1.5 rounded-full bg-[#f2ece3]/85 shadow-sm" />
          )}
        </div>

        {hud.prompt && (
          <div className="mt-2 px-3 py-1 rounded bg-[#080b10]/88 border border-white/10 text-center whitespace-nowrap">
            <div className="text-xs font-medium text-[#f5efe6]">{hud.prompt.label}</div>
            {hud.prompt.sublabel && (
              <div className="text-[11px] text-[#c28e88]">{hud.prompt.sublabel}</div>
            )}
          </div>
        )}
      </div>

      {/* Held Item, Tranquilizer Pistol (2 darts max) & Stealth Status */}
      <div
        className={`fixed flex flex-col gap-1.5 ${
          touchActive
            ? 'top-20 sm:top-28 left-2.5 sm:left-5 max-w-[240px]'
            : 'bottom-4 left-4 sm:bottom-5 sm:left-5 min-w-[215px]'
        }`}
      >
        <div className="flex items-stretch gap-2">
          {/* Active Tool / Key Slot */}
          <div
            className={`flex items-center gap-2 bg-[#0a0d13]/85 border rounded-md px-2.5 py-1.5 flex-1 ${
              !hud.tranquilizerEquipped ? 'border-[#c5a36c]/40' : 'border-white/12 opacity-75'
            }`}
          >
            <div className="w-7 h-7 rounded bg-[#141923] border border-white/10 flex items-center justify-center shrink-0">
              {hud.heldItem ? (
                <ItemSvgIcon item={hud.heldItem} className="w-5 h-5" />
              ) : (
                <span className="text-xs text-[#6e6962]">—</span>
              )}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-medium text-[#f0e9df] truncate">
                {hud.heldItem ? ITEM_LABELS[hud.heldItem] : 'Empty Hands'}
              </span>
              {!touchActive && (
                <span className="text-[11px] text-[#978f85]">
                  {hud.heldItem ? '[Q] Drop (Loud Alert)' : '[E] Pick Up / Search'}
                </span>
              )}
            </div>
          </div>

          {/* Throwable Distraction Slot */}
          {hud.throwableCount > 0 && hud.heldThrowable && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onThrow}
              aria-label={`Throw ${ITEM_LABELS[hud.heldThrowable]}`}
              className="pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0a0d13]/85 border border-[#c5a36c]/45 text-[#efe6d8] hover:border-[#e5c58e] transition-colors cursor-pointer"
            >
              <ItemSvgIcon item={hud.heldThrowable} className="w-5 h-5 shrink-0" />
              <div className="flex flex-col text-left leading-tight">
                <span className="text-[11px] font-semibold font-mono-num">
                  {touchActive ? 'Throw' : '[G / RMB] Throw'}
                </span>
                <span className="text-[10px] text-[#d6be96] font-mono-num">
                  {hud.throwableCount}/{hud.maxThrowables} pouch
                </span>
              </div>
            </button>
          )}

          {/* Tranquilizer Pistol Slot */}
          {hud.hasTranquilizer && (
            <button
              type="button"
              tabIndex={-1}
              onClick={onToggleTranquilizer}
              className={`pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-md border transition-colors cursor-pointer ${
                hud.tranquilizerEquipped
                  ? 'bg-[#10242c]/90 border-[#45d3e6]/65 text-[#e8fbff]'
                  : 'bg-[#0a0d13]/85 border-white/12 text-[#b9b2a8] hover:border-white/30'
              }`}
            >
              <ItemSvgIcon item="tranquilizer_gun" className="w-5 h-5 shrink-0" />
              <div className="flex flex-col text-left leading-tight">
                <span className="text-[11px] font-semibold font-mono-num">[1] Tranq</span>
                <span className="text-[10px] text-[#7edee9] font-mono-num">
                  {hud.dartAmmo}/{hud.maxDartAmmo} darts
                </span>
              </div>
            </button>
          )}
        </div>

        {!touchActive && (
          <div className="flex items-center gap-3 text-[11px] text-[#9f978c] px-1">
            <span>
              {hud.isCrouching
                ? 'Crouching (Silent)'
                : hud.isSprinting
                  ? 'Sprinting'
                  : hud.detectedInput === 'fire_tv'
                    ? 'D-Pad Move/Turn · Select Use · Back Pause'
                    : hud.detectedInput === 'gamepad'
                      ? 'L-Stick Move · R-Stick Look · A Use · Start Pause'
                      : 'Standing (Shift Sprint)'}
            </span>
            {!hud.pointerLocked && hud.detectedInput === 'pc' && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onRequestLock}
                  className="pointer-events-auto underline text-[#d9ba84] hover:text-white cursor-pointer"
                >
                  Click screen to lock mouse
                </button>
              </>
            )}
          </div>
        )}
      </div>
      </div>
    </>
  );
};
